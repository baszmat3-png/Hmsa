'use strict';
/* خادم همسة: واجهة التطبيق + لوحة التحكم + واجهة برمجية (بدون مكتبات خارجية) */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_CHANGES = 3;                         // الحد الأقصى لتغيير الرقم واسم المستخدم لكل حساب
const DEMO_OTP = process.env.DEMO_OTP !== '0'; // يُرجع الرمز في الاستجابة عندما لا توجد قناة إرسال فعلية
const ADMIN_HASH = (process.env.ADMIN_CODE_HASH || '').toLowerCase();

/* ---------- التخزين ---------- */
let db = { msgs: [], seq: 0, users: [], changes: [], audit: [], waLog: [], wa: { enabled: false, provider: 'wpsender', url: '', key: '', sender: '', otp: true } };
try { fs.mkdirSync(DATA_DIR, { recursive: true }); db = Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); } catch (e) { /* أول تشغيل */ }
const GIFT_SEED = [
  ['rose', 'وردة', 'Rose', '🌹', 10], ['heart', 'قلب', 'Heart', '❤️', 25], ['teddy', 'دبدوب', 'Teddy bear', '🧸', 50], ['cake', 'كعكة', 'Cake', '🎂', 75],
  ['box', 'علبة هدية', 'Gift box', '🎁', 100], ['bouquet', 'باقة ورد', 'Bouquet', '💐', 150], ['trophy', 'كأس', 'Trophy', '🏆', 250],
  ['ring', 'خاتم', 'Ring', '💍', 500], ['car', 'سيارة', 'Sports car', '🏎️', 1000], ['crown', 'تاج', 'Crown', '👑', 2500]];
if (!Array.isArray(db.gifts) || !db.gifts.length) db.gifts = GIFT_SEED.map((g, i) => ({ id: g[0], name: g[1], nameEn: g[2], emoji: g[3], price: g[4], enabled: true, sort: i + 1, sent: 0 }));
db.giftLog = db.giftLog || [];
const welcomeStars = () => Number.isInteger(db.welcomeStars) ? db.welcomeStars : 1000;
const bal = u => { if (!Number.isInteger(u.stars)) { u.stars = welcomeStars(); save(); } return u.stars; };
let saveT = null, dirtyAt = 0;
/* ----- PostgreSQL (اختياري: يُفعَّل بوجود DATABASE_URL، وإلا يُستخدم ملف db.json) ----- */
const PGC = process.env.DATABASE_URL ? new (require('./pg'))(process.env.DATABASE_URL) : null;
const UH = new Map(), KH = new Map(), mediaQ = []; let msgsSaved = 0, pgBusy = null, pgAgain = false;
const h5 = x => crypto.createHash('md5').update(x).digest('hex');
const SKIP_KV = new Set(['users', 'msgs']);
async function pgInit() {
  for (const q of ['create table if not exists users(id text primary key, d jsonb not null)', 'create table if not exists msgs(seq bigint primary key, d jsonb not null)', 'create table if not exists kv(k text primary key, d jsonb not null)', 'create table if not exists media(id text primary key, d bytea not null)']) await PGC.query(q);
  const [u, m, k] = await Promise.all([PGC.query('select d from users'), PGC.query('select d from msgs order by seq'), PGC.query('select k, d from kv')]);
  if (u.rows.length || m.rows.length || k.rows.length) {
    db.users = u.rows.map(r => JSON.parse(r.d)); db.msgs = m.rows.map(r => JSON.parse(r.d)); for (const r of k.rows) db[r.k] = JSON.parse(r.d);
    for (const x of db.users) UH.set(x.id, h5(JSON.stringify(x))); msgsSaved = db.msgs.length; for (const key of Object.keys(db)) if (!SKIP_KV.has(key)) KH.set(key, h5(JSON.stringify(db[key])));
    console.log('postgres loaded:', db.users.length, 'users,', db.msgs.length, 'msgs');
  } else {
    let file = null; try { file = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { }
    if (file) { console.log('importing db.json into postgres:', (file.users || []).length, 'users,', (file.msgs || []).length, 'msgs'); migrateMedia(); for (const [dir, pre] of [[MEDIA_DIR, ''], [path.join(DATA_DIR, 'ids'), 'id-']]) { let fl = []; try { fl = fs.readdirSync(dir); } catch (e) { } for (const f of fl) try { qPut(pre + (pre ? f.replace(/\.txt$/, '') : f), fs.readFileSync(path.join(dir, f))); } catch (e) { } }
      await flushPg(); try { fs.renameSync(DB_FILE, DB_FILE + '.migrated'); } catch (e) { } }
  }
}
async function upsertBatch(table, key, rows) {
  for (let i = 0; i < rows.length; i += 200) {
    const part = rows.slice(i, i + 200), ph = part.map((_, j) => '($' + (2 * j + 1) + ',$' + (2 * j + 2) + ')').join(',');
    await PGC.query('insert into ' + table + '(' + key + ',d) values ' + ph + ' on conflict (' + key + ') do update set d = excluded.d', part.flatMap(r => r));
  }
}
async function flushPg() {
  if (pgBusy) { pgAgain = true; return pgBusy; }
  pgBusy = (async () => {
    do {
      pgAgain = false; dirtyAt = 0;
      try {
        const us = [], uh = [], kv = [], kh = [];
        for (const u of db.users) { const j = JSON.stringify(u), h = h5(j); if (UH.get(u.id) !== h) { us.push([u.id, j]); uh.push([u.id, h]); } }
        for (const key of Object.keys(db)) if (!SKIP_KV.has(key)) { const j = JSON.stringify(db[key]), h = h5(j); if (KH.get(key) !== h) { kv.push([key, j]); kh.push([key, h]); } }
        const ms = db.msgs.slice(msgsSaved), upto = db.msgs.length;
        if (us.length || kv.length || ms.length) {
          await PGC.query('begin');
          try { await upsertBatch('users', 'id', us); await upsertBatch('kv', 'k', kv); for (let i = 0; i < ms.length; i += 200) { const part = ms.slice(i, i + 200); await PGC.query('insert into msgs(seq,d) values ' + part.map((_, j) => '($' + (2 * j + 1) + ',$' + (2 * j + 2) + ')').join(',') + ' on conflict (seq) do nothing', part.flatMap(g => [g.seq, JSON.stringify(g)])); } await PGC.query('commit'); }
          catch (e) { await PGC.query('rollback').catch(() => { }); throw e; }
          uh.forEach(([id, h]) => UH.set(id, h)); kh.forEach(([k, h]) => KH.set(k, h)); msgsSaved = upto;
        }
        while (mediaQ.length) { const [k, b] = mediaQ[0]; if (b) await PGC.query('insert into media(id,d) values($1,$2) on conflict (id) do update set d = excluded.d', [k, '\\x' + b.toString('hex')]); else await PGC.query('delete from media where id=$1', [k]); mediaQ.shift(); }
      } catch (e) { console.error('pg save failed', e.message); pgAgain = false; setTimeout(save, 5000); }
    } while (pgAgain);
  })().finally(() => { pgBusy = null; });
  return pgBusy;
}
function flush() { if (PGC) return flushPg(); dirtyAt = 0; try { const t = DB_FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(db)); fs.renameSync(t, DB_FILE); } catch (e) { console.error('save failed', e.message); } }
function save() { if (!dirtyAt) dirtyAt = Date.now(); clearTimeout(saveT); saveT = setTimeout(flush, Date.now() - dirtyAt > 2000 ? 0 : 200); }
process.on('SIGTERM', async () => { try { await flush(); } catch (e) { } process.exit(0); });
const qPut = (k, buf) => { if (PGC) { mediaQ.push([k, buf]); save(); } }, qDel = k => { if (PGC) { mediaQ.push([k, null]); save(); } };
async function pgBlob(k) { if (!PGC) return null; try { const r = await PGC.query('select encode(d,$1) as h from media where id=$2', ['hex', k]); return r.rows[0] ? Buffer.from(r.rows[0].h, 'hex') : null; } catch (e) { return null; } }

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const rid = () => crypto.randomBytes(8).toString('hex');
const now = () => new Date().toISOString();
const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/* ---------- معلومات العميل ---------- */
const MODELS = { 'CLK-LX1': 'Honor X7b', 'CLK-LX2': 'Honor X7b', 'CLK-LX3': 'Honor X7b', 'ALI-NX1': 'Honor X9b', 'ALI-NX2': 'Honor X9b', 'STK-LX1': 'Honor 9X', 'SM-S918B': 'Galaxy S23 Ultra', 'SM-S911B': 'Galaxy S23', 'SM-S928B': 'Galaxy S24 Ultra', 'SM-S921B': 'Galaxy S24', 'SM-S908B': 'Galaxy S22 Ultra', 'SM-A546B': 'Galaxy A54 5G', 'SM-A346B': 'Galaxy A34 5G', 'SM-A536B': 'Galaxy A53 5G' };
const prettyModel = t => String(t || '').replace(/(?<![(\w-])([A-Z]{2,3}-[A-Z]{1,2}\d{1,3}[A-Z]?)(?![)\w-])/g, (m0, c) => MODELS[c] ? MODELS[c] + ' (' + c + ')' : c);
function clientInfo(req) {
  const ip = String(req.headers['x-real-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '').trim().replace(/^::ffff:/, '');
  const ua = String(req.headers['user-agent'] || '').slice(0, 300);
  const hint = k => String(req.headers[k] || '').replace(/^"|"$/g, '');
  let name = '', os = '', browser = '';
  const model = hint('sec-ch-ua-model'), plat = hint('sec-ch-ua-platform'), pv = hint('sec-ch-ua-platform-version');
  let m;
  if ((m = ua.match(/Android ([\d.]+); ([^)]+?)(?: Build|\))/))) { os = 'Android ' + (pv ? pv.split('.')[0] : m[1].split('.')[0]); name = prettyModel(model || (m[2] !== 'K' ? m[2] : 'Android')); }
  else if (/iPhone/.test(ua)) { name = 'iPhone'; os = 'iOS ' + ((ua.match(/OS (\d+)_/) || [])[1] || ''); }
  else if (/iPad/.test(ua)) { name = 'iPad'; os = 'iPadOS'; }
  else if (/Windows/.test(ua)) { name = 'كمبيوتر Windows'; os = 'Windows'; }
  else if (/Macintosh/.test(ua)) { name = 'Mac'; os = 'macOS'; }
  else if (/Linux/.test(ua)) { name = 'Linux'; os = 'Linux'; }
  else { name = plat || 'جهاز غير معروف'; os = plat || ''; }
  if ((m = ua.match(/(Edg|OPR|Firefox|SamsungBrowser)\/([\d]+)/))) browser = { Edg: 'Edge', OPR: 'Opera', Firefox: 'Firefox', SamsungBrowser: 'Samsung Internet' }[m[1]] + ' ' + m[2];
  else if ((m = ua.match(/Chrome\/(\d+)/))) browser = 'Chrome ' + m[1];
  else if ((m = ua.match(/Version\/(\d+).*Safari/))) browser = 'Safari ' + m[1];
  return { ip, ua, device: prettyModel(name.trim()), os: os.trim(), browser };
}
const devLabel = c => [c.device, c.os].filter(Boolean).join(' · ');

/* ---------- حدود المعدّل ---------- */
const hits = new Map();
function limit(key, max, ms) {
  const t = Date.now(), a = (hits.get(key) || []).filter(x => t - x < ms);
  if (a.length >= max) { hits.set(key, a); return false; }
  a.push(t); hits.set(key, a); return true;
}
setInterval(() => { const t = Date.now(); for (const [k, a] of hits) if (!a.some(x => t - x < 3600e3)) hits.delete(k); for (const [k, o] of otps) if (o.exp < t - 600e3) otps.delete(k); for (const [k, e] of adminSess) if (e < t) adminSess.delete(k); }, 600e3).unref();

/* ---------- رموز التحقق ---------- */
const otps = new Map();
const validPhone = p => /^7\d{9}$/.test(p);
async function deliverOtp(phone, code) {
  const w = db.wa;
  if (!(w.enabled && w.otp && w.url && w.key)) return false;
  try { await sendWA('964' + phone, `رمز التحقق الخاص بك في همسة: ${code}\nصالح لمدة دقيقتين. لا تشاركه مع أحد.`); return true; }
  catch (e) { console.error('wa otp failed:', e.message); return false; }
}
async function sendWA(to, message) {
  const w = db.wa;
  if (!w.url || !w.key) throw new Error('لم يتم إعداد بوابة واتساب');
  let r;
  if (w.provider === 'ultramsg') {
    const body = new URLSearchParams({ token: w.key, to: '+' + to, body: message });
    r = await fetch(w.url.replace(/\/$/, '') + '/messages/chat', { method: 'POST', body, signal: AbortSignal.timeout(15000) });
  } else {
    r = await fetch(w.url.replace(/\/$/, '') + '/api/send', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': w.key }, body: JSON.stringify({ to, message }), signal: AbortSignal.timeout(15000) });
  }
  const j = await r.json().catch(() => ({}));
  const ok = r.ok && j.success !== false && !j.error;
  db.waLog.unshift({ id: rid(), to: maskPhone(to.replace(/^964/, '')), at: now(), ok, note: ok ? '' : String(j.error || r.status).slice(0, 120) });
  db.waLog.length = Math.min(db.waLog.length, 100); save();
  if (!ok) throw new Error(String(j.error || 'HTTP ' + r.status));
}
async function otpSend(phone, key, ip) {
  if (!limit('o:' + key, 1, 55e3)) throw httpErr(429, 'انتظر دقيقة قبل طلب رمز جديد');
  if (!limit('oi:' + ip, 12, 600e3)) throw httpErr(429, 'طلبات كثيرة، حاول لاحقاً');
  const code = String(crypto.randomInt(100000, 1000000));
  otps.set(key, { code, exp: Date.now() + 120e3, tries: 0, lock: 0 });
  const sent = await deliverOtp(phone, code);
  const out = { resendIn: 60, expiresIn: 120, channel: sent ? 'whatsapp' : 'demo' };
  if (!sent) { if (DEMO_OTP) out.demoCode = code; else throw httpErr(503, 'خدمة إرسال الرموز غير مفعّلة بعد'); }
  return out;
}
function otpCheck(key, code) {
  const o = otps.get(key);
  if (!o || o.exp < Date.now()) throw httpErr(400, 'انتهت صلاحية الرمز، أعد الإرسال');
  if (o.lock > Date.now()) throw httpErr(429, 'محاولات كثيرة، انتظر قليلاً');
  if (!safeEq(String(code), o.code)) { o.tries++; if (o.tries >= 5) { o.lock = Date.now() + 30e3; o.tries = 0; throw httpErr(429, 'محاولات كثيرة، انتظر 30 ثانية'); } throw httpErr(400, 'رمز غير صحيح، المتبقي ' + (5 - o.tries) + ' محاولات'); }
  otps.delete(key);
}

/* ---------- المستخدمون ---------- */
const httpErr = (s, m) => Object.assign(new Error(m), { status: s });
const byPhone = p => db.users.find(u => u.phone === p);
const pubUser = u => ({ vf: u.verified ? 1 : 0, vst: u.vf ? u.vf.st : '', vnote: u.vf && u.vf.st === 'rejected' ? u.vf.note || '' : '', id: u.id, lock: u.lock || null, xs: u.xs || null, phone: u.phone, name: u.name || '', username: u.username || '', bio: u.bio || '', photo: getImg(u.photo), profileDone: !!u.profileDone, left: { username: MAX_CHANGES - (u.cnt.username || 0), phone: MAX_CHANGES - (u.cnt.phone || 0) }, prefs: u.prefs || {}, tfa: !!u.tfa, email: u.email || '', passkey: !!u.pk });
function touch(u, c) {
  const t = now(), dv = u.devices.find(d => d.label === devLabel(c) && d.browser === c.browser);
  if (dv) dv.last = t; else u.devices.unshift({ label: devLabel(c), name: c.device, os: c.os, browser: c.browser, ua: c.ua, first: t, last: t });
  u.devices.length = Math.min(u.devices.length, 10);
  if (c.ip) { const ipx = u.ips.find(x => x.ip === c.ip); if (ipx) ipx.at = t; else u.ips.unshift({ ip: c.ip, at: t }); u.ips.sort((a, b) => b.at.localeCompare(a.at)); u.ips.length = Math.min(u.ips.length, 20); }
  u.lastSeen = t;
}
function logChange(u, field, oldV, newV, c) { db.changes.unshift({ id: rid(), uid: u.id, field, old: oldV, new: newV, at: now(), ip: c.ip, device: devLabel(c) }); if (db.changes.length > 5000) db.changes.length = 5000; }
const TC = new Map();
function authUser(req) {
  const h = String(req.headers.authorization || '');
  if (!h.startsWith('Bearer ')) throw httpErr(401, 'غير مصرح');
  const th = sha(h.slice(7)); let u = TC.get(th); if (!(u && u.tokens.includes(th))) { u = db.users.find(x => x.tokens.includes(th)); if (u) { if (TC.size > 20000) TC.clear(); TC.set(th, u); } }
  if (!u) throw httpErr(401, 'انتهت الجلسة، سجّل الدخول من جديد');
  if (u.status === 'banned') throw httpErr(403, 'هذا الحساب موقوف');
  return u;
}

const pwHash = (pw, salt) => crypto.scryptSync(String(pw), salt, 32).toString('hex');
const pwOk = (u, pw) => { if (!u.tfa) return false; try { return crypto.timingSafeEqual(Buffer.from(pwHash(pw, u.tfa.salt), 'hex'), Buffer.from(u.tfa.hash, 'hex')); } catch (e) { return false; } };
const tmp2fa = new Map();
function issue(u, c) {
  const token = crypto.randomBytes(32).toString('hex'), th = sha(token), t = now();
  u.tokens.unshift(th); u.tokens.length = Math.min(u.tokens.length, 5);
  u.sess = u.sess || []; u.sess.unshift({ id: rid(), h: th, label: devLabel(c), name: c.device, os: c.os, browser: c.browser, ip: c.ip, first: t, last: t }); u.sess = u.sess.filter(x => u.tokens.includes(x.h));
  touch(u, c); return token;
}
const curTh = req => sha(String(req.headers.authorization || '').slice(7));
const PRIV_KEYS = ['ph', 'ls', 'pp', 'fw', 'cl', 'vm', 'msg', 'bd', 'gift', 'bio', 'add'], PRIV_VAL = ['all', 'contacts', 'none'];
function sanitizePrefs(body, cur) {
  const o = { ...cur };
  for (const k of PRIV_KEYS) if (body[k] !== undefined) { if (!PRIV_VAL.includes(body[k])) throw httpErr(400, 'قيمة غير صالحة'); o[k] = body[k]; }
  for (const k of PRIV_KEYS) { const e = 'ex_' + k; if (body[e] !== undefined) { if (!Array.isArray(body[e]) || body[e].length > 100) throw httpErr(400, 'قائمة الاستثناءات غير صالحة'); o[e] = body[e].map(x => String(x).slice(0, 40)); } }
  if (body.autodel !== undefined) { const n = Number(body.autodel); if (!Number.isInteger(n) || n < 0 || n > 3650) throw httpErr(400, 'مدة غير صالحة'); o.autodel = n; }
  if (body.selfdestruct !== undefined) { const n = Number(body.selfdestruct); if (![1, 3, 6, 12, 18, 24].includes(n)) throw httpErr(400, 'مدة غير صالحة'); o.selfdestruct = n; }
  if (body.sessTtl !== undefined) { const n = Number(body.sessTtl); if (![0, 7, 30, 90, 180, 365].includes(n)) throw httpErr(400, 'مدة غير صالحة'); o.sessTtl = n; }
  if (body.blocked !== undefined) { if (!Array.isArray(body.blocked) || body.blocked.length > 300) throw httpErr(400, 'قائمة غير صالحة'); o.blocked = body.blocked.map(x => String(x).slice(0, 40)); }
  if (body.folders !== undefined) { if (!Array.isArray(body.folders) || body.folders.length > 30) throw httpErr(400, 'المجلدات غير صالحة'); o.folders = body.folders.map(f => ({ id: String(f.id || rid()).slice(0, 20), n: cleanName(f.n).slice(0, 24) })).filter(f => f.n); }
  return o;
}
const cleanName = v => String(v || '').replace(/\s+/g, ' ').trim();
const validUser = v => /^[a-z][a-z0-9_]{4,31}$/.test(v);
const validPhoto = v => typeof v === 'string' && v.length <= 140000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);

/* ---------- الإخفاء الجزئي ---------- */
function fullPhone(p) { p = String(p || '').replace(/\D/g, '').replace(/^964/, '').replace(/^0/, ''); return p.length === 10 ? `+964 ${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}` : (p ? '+964 ' + p : ''); }
function maskPhone(p) { p = String(p).replace(/\D/g, '').replace(/^964/, '').replace(/^0/, ''); return p.length === 10 ? `+964 ${p.slice(0, 3)} ••• ••${p.slice(8)}` : '••••'; }
function maskIp(ip) { if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { const a = ip.split('.'); return `${a[0]}.${a[1]}.•••.••`; } const g = String(ip).split(':'); return g.slice(0, 2).join(':') + ':••••:••••'; }

/* ---------- إشعارات FCM (HTTP v1) بمفتاح الخدمة من متغيّر البيئة ---------- */
let fcmAuth = null;
async function fcmToken() {
  if (fcmAuth && fcmAuth.exp > Date.now() + 60e3) return fcmAuth;
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT), t = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const h = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(h).sign(sa.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + h + '.' + sig, signal: AbortSignal.timeout(10000) });
  const j = await r.json(); if (!j.access_token) throw new Error('fcm auth failed');
  return (fcmAuth = { tok: j.access_token, exp: Date.now() + j.expires_in * 1000, pid: sa.project_id });
}
/* ---------- جهات الاتصال: المطابقة بالبصمات فقط (لا تُخزَّن أرقام غير المسجلين) ---------- */
const phHash = n => sha('hamsa-ph:' + n);
function contactMatches(u) {
  const set = new Set(u.ch || []); if (!set.size) return [];
  const out = [];
  for (const x of db.users) {
    if (x === u || !x.profileDone || x.status === 'banned' || !x.phone) continue;
    const h = phHash(x.phone); if (!set.has(h)) continue;
    out.push({ h, id: x.id, vf: x.verified ? 1 : 0, name: x.name, username: x.username, hp: x.photo && canSeePhoto(x, u) ? 1 : 0 });
  }
  return out;
}
function canSeePhoto(owner, viewer) { const v = (owner.prefs || {}).pp || 'all'; if (v === 'none') return false; if (v === 'contacts') return !!viewer.phone && (owner.ch || []).includes(phHash(viewer.phone)); return true; }
function notifyJoin(nu) {
  if (!nu.phone) return; const h = phHash(nu.phone);
  for (const v of db.users) {
    if (v === nu || !(v.ch || []).includes(h)) continue;
    v.notifs = v.notifs || []; v.notifs.unshift({ id: rid(), type: 'join', uid: nu.id, h, name: nu.name, at: now(), seen: false }); v.notifs.length = Math.min(v.notifs.length, 50);
    pushTo(v, 'انضم ' + nu.name + ' إلى همسة', 'أحد جهات اتصالك صار على همسة. ابدأ المحادثة الآن.').catch(() => {});
  }
}
async function pushTo(u, title, body) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !(u.push || []).length) return 0;
  let a; try { a = await fcmToken(); } catch (e) { console.error('fcm:', e.message); return 0; }
  let n = 0;
  for (const t of [...u.push]) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.pid}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + a.tok, 'content-type': 'application/json' }, body: JSON.stringify({ message: { token: t, data: { title, body }, webpush: { headers: { Urgency: 'high' } } } }), signal: AbortSignal.timeout(10000) }).catch(() => null);
    if (r && r.ok) n++; else if (r && r.status === 404) u.push = u.push.filter(x => x !== t);
  }
  save(); return n;
}

/* ---------- لوحة التحكم ---------- */
const adminSess = new Map();
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function adminAuth(req) {
  const t = String(req.headers['x-admin-token'] || ''), e = adminSess.get(sha(t));
  if (!t || !e || e < Date.now()) throw httpErr(401, 'انتهت جلسة اللوحة');
}
function audit(action, target, meta) { db.audit.unshift({ id: rid(), by: 'المشرف', action, target, at: now(), meta: meta || null }); if (db.audit.length > 2000) db.audit.length = 2000; save(); }
const adminUser = u => ({ verified: !!u.verified, vst: u.vf ? u.vf.st : '', push: (u.push || []).length > 0, id: u.id, name: u.name || '(لم يكمل الملف)', username: u.username || '', status: u.status || 'active', createdAt: u.createdAt, lastSeen: u.lastSeen, phone: fullPhone(u.phone), email: u.email || u.gemail || '', ips: u.ips.map(x => ({ ip: x.ip, at: x.at })), devices: u.devices.map(d => ({ label: prettyModel(d.label), name: prettyModel(d.name), os: d.os, browser: d.browser, first: d.first, last: d.last })), cnt: { username: u.cnt.username || 0, phone: u.cnt.phone || 0 }, max: MAX_CHANGES, bio: u.bio || '', hasPhoto: !!u.photo });
const maskVal = (f, v) => f === 'phone' ? fullPhone(v) : f === 'photo' ? '[صورة]' : v;

async function handleApi(req, res, url, body) {
  const m = req.method, p = url.pathname, c = clientInfo(req);
  const send = (o, s = 200) => json(res, s, o);

  /* ===== تسجيل الدخول برمز OTP ===== */
  if (m === 'POST' && p === '/api/otp/send') {
    const phone = String(body.phone || '').replace(/\D/g, '').replace(/^0/, '');
    if (!validPhone(phone)) throw httpErr(400, 'رقم هاتف غير صالح');
    const u = byPhone(phone); if (u && u.status === 'banned') throw httpErr(403, 'هذا الحساب موقوف');
    return send(await otpSend(phone, 'login:' + phone, c.ip));
  }
  if (m === 'POST' && p === '/api/otp/verify') {
    const phone = String(body.phone || '').replace(/\D/g, '').replace(/^0/, '');
    if (!validPhone(phone)) throw httpErr(400, 'رقم هاتف غير صالح');
    otpCheck('login:' + phone, body.code);
    let u = byPhone(phone), isNew = false;
    if (u && u.status === 'banned') throw httpErr(403, 'هذا الحساب موقوف');
    if (!u) { isNew = true; u = { id: rid(), phone, name: '', username: '', bio: '', photo: '', status: 'active', createdAt: now(), profileDone: false, cnt: { username: 0, phone: 0 }, devices: [], ips: [], tokens: [] }; db.users.push(u); }
    if (u.tfa) { const tmp = crypto.randomBytes(16).toString('hex'); tmp2fa.set(tmp, { uid: u.id, exp: Date.now() + 300e3 }); return send({ need2fa: true, tmp }); }
    const token = issue(u, c); save();
    return send({ token, isNew, user: pubUser(u) });
  }
  if (m === 'POST' && p === '/api/logout') { const u = authUser(req), th = sha(String(req.headers.authorization).slice(7)); u.tokens = u.tokens.filter(x => x !== th); save(); return send({ ok: true }); }

  /* ===== الحساب: لا يعدّله إلا صاحبه بجلسته ===== */
  if (p === '/api/me' && m === 'GET') { const u = authUser(req); touch(u, c); save(); return send({ user: pubUser(u) }); }
  if (p === '/api/me' && m === 'PATCH') {
    const u = authUser(req); touch(u, c);
    if (body.name !== undefined) { const n = cleanName(body.name); if (n.length < 2 || n.length > 40) throw httpErr(400, 'الاسم من 2 إلى 40 حرفاً'); if (n !== u.name) { if (u.profileDone || u.name) logChange(u, 'name', u.name, n, c); u.name = n; } }
    if (body.bio !== undefined) { const b = cleanName(body.bio).slice(0, 70); if (b !== u.bio) { if (u.profileDone) logChange(u, 'bio', u.bio, b, c); u.bio = b; } }
    if (body.photo !== undefined) { if (!validPhoto(body.photo)) throw httpErr(400, 'الصورة غير صالحة أو كبيرة جداً'); if (u.profileDone) logChange(u, 'photo', u.photo ? '[صورة]' : '', '[صورة]', c); const old = u.photo; u.photo = putImg(body.photo) || u.photo; if (old !== u.photo) dropImg(old); }
    if (body.setup && !u.profileDone) {            // الإعداد الأول: اسم المستخدم الأول لا يُحتسب كتغيير
      const un = String(body.username || '').toLowerCase();
      if (!validUser(un)) throw httpErr(400, 'اسم المستخدم: 5 أحرف على الأقل، إنجليزي أو أرقام أو _ ويبدأ بحرف');
      if (db.users.some(x => x !== u && x.username === un)) throw httpErr(409, 'اسم المستخدم مستخدم من قبل');
      if (!u.name) throw httpErr(400, 'أدخل اسمك');
      u.username = un; u.profileDone = true; logChange(u, 'created', '', '@' + un, c);
      notifyJoin(u);
    }
    save(); return send({ user: pubUser(u) });
  }
  if (p === '/api/me/username' && m === 'PATCH') {
    const u = authUser(req), un = String(body.username || '').toLowerCase();
    if (!u.profileDone) throw httpErr(400, 'أكمل ملفك الشخصي أولاً');
    if (!validUser(un)) throw httpErr(400, 'اسم المستخدم: 5 أحرف على الأقل، إنجليزي أو أرقام أو _ ويبدأ بحرف');
    if (un === u.username) throw httpErr(400, 'هذا هو اسمك الحالي');
    if ((u.cnt.username || 0) >= MAX_CHANGES) throw httpErr(403, 'استنفدت تغييرات اسم المستخدم (3 من 3)');
    if (db.users.some(x => x !== u && x.username === un)) throw httpErr(409, 'اسم المستخدم مستخدم من قبل');
    logChange(u, 'username', '@' + u.username, '@' + un, c); u.username = un; u.cnt.username = (u.cnt.username || 0) + 1; touch(u, c); save();
    return send({ user: pubUser(u) });
  }
  if (p === '/api/me/phone/send' && m === 'POST') {
    const u = authUser(req), ph = String(body.phone || '').replace(/\D/g, '').replace(/^0/, '');
    if (!validPhone(ph)) throw httpErr(400, 'رقم هاتف غير صالح');
    if ((u.cnt.phone || 0) >= MAX_CHANGES) throw httpErr(403, 'استنفدت تغييرات رقم الهاتف (3 من 3)');
    if (ph === u.phone) throw httpErr(400, 'هذا هو رقمك الحالي');
    if (byPhone(ph)) throw httpErr(409, 'هذا الرقم مسجّل في حساب آخر');
    return send(await otpSend(ph, 'ph:' + u.id + ':' + ph, c.ip));
  }
  if (p === '/api/me/lock' && (m === 'PUT' || m === 'DELETE')) {
    const u = authUser(req);
    if (m === 'DELETE') delete u.lock;
    else { if (!/^[A-Za-z0-9+/=_-]{8,64}$/.test(String(body.s || '')) || !/^[A-Za-z0-9+/=_-]{8,64}$/.test(String(body.h || ''))) throw httpErr(400, 'بيانات غير صالحة'); u.lock = { s: body.s, h: body.h }; }
    save(); return send({ user: pubUser(u) });
  }
  if (p === '/api/me/lock/reset' && m === 'POST') { const u = authUser(req); if (!u.lock) throw httpErr(400, 'رمز القفل غير مفعّل'); return send(await otpSend(u.phone, 'lk:' + u.id, c.ip)); }
  if (p === '/api/me/lock/reset/verify' && m === 'POST') { const u = authUser(req); otpCheck('lk:' + u.id, body.code); delete u.lock; logChange(u, 'lock', '', 'reset', c); save(); return send({ user: pubUser(u) }); }
  if (p === '/api/me/xs' && m === 'PUT') {
    const u = authUser(req), K = ['acc', 'rad', 'lst', 'swp', 'nightAuto', 'nf', 'nt', 'fs', 'theme', 'noAnim', 'entSend', 'fold', 'hid', 'cst', 'ad', 'lockAfter', 'pc', 'cj', 'cmu', 'mych', 'chs', 'autoplay'], o = {};
    if (!body.v || typeof body.v !== 'object' || Array.isArray(body.v)) throw httpErr(400, 'بيانات غير صالحة');
    for (const k of K) if (body.v[k] !== undefined) o[k] = body.v[k];
    if (JSON.stringify(o).length > 40000) throw httpErr(413, 'الإعدادات كبيرة جداً');
    u.xs = o; save(); return send({ ok: true });
  }
  if (p === '/api/me/phone/verify' && m === 'POST') {
    const u = authUser(req), ph = String(body.phone || '').replace(/\D/g, '').replace(/^0/, '');
    if (!validPhone(ph)) throw httpErr(400, 'رقم هاتف غير صالح');
    if ((u.cnt.phone || 0) >= MAX_CHANGES) throw httpErr(403, 'استنفدت تغييرات رقم الهاتف (3 من 3)');
    if (byPhone(ph)) throw httpErr(409, 'هذا الرقم مسجّل في حساب آخر');
    otpCheck('ph:' + u.id + ':' + ph, body.code);
    logChange(u, 'phone', u.phone, ph, c); u.phone = ph; u.cnt.phone = (u.cnt.phone || 0) + 1; touch(u, c); save();
    return send({ user: pubUser(u) });
  }

  if (m === 'GET' && p === '/api/config') return send({ google: process.env.GOOGLE_CLIENT_ID || '' });
  if (m === 'POST' && p === '/api/auth/google') {
    const cid = process.env.GOOGLE_CLIENT_ID; if (!cid) throw httpErr(503, 'تسجيل الدخول عبر Google غير مفعّل بعد');
    if (!limit('gg:' + c.ip, 20, 900e3)) throw httpErr(429, 'محاولات كثيرة، حاول بعد قليل');
    const cred = String(body.credential || ''); if (cred.length < 100 || cred.length > 4000) throw httpErr(400, 'بيانات Google غير صالحة');
    let g; try { const r = await fetch((process.env.GOOGLE_TOKENINFO_URL || 'https://oauth2.googleapis.com/tokeninfo') + '?id_token=' + encodeURIComponent(cred)); g = await r.json(); if (!r.ok) g = null; } catch (e) { throw httpErr(502, 'تعذّر الاتصال بخدمة Google'); }
    if (!g || g.aud !== cid || !['accounts.google.com', 'https://accounts.google.com'].includes(g.iss) || String(g.email_verified) !== 'true' || !g.sub || Number(g.exp) * 1000 < Date.now()) throw httpErr(401, 'تعذّر التحقق من حساب Google');
    if (body.nonce && g.nonce !== String(body.nonce)) throw httpErr(401, 'تعذّر التحقق من حساب Google');
    let u = db.users.find(x => x.gsub === g.sub);
    if (u && u.status === 'banned') throw httpErr(403, 'هذا الحساب موقوف');
    if (!u) { u = { id: rid(), phone: '', gsub: g.sub, gemail: String(g.email).toLowerCase(), name: cleanName(g.name).slice(0, 40), username: '', bio: '', photo: '', status: 'active', createdAt: now(), profileDone: false, cnt: { username: 0, phone: 0 }, devices: [], ips: [], tokens: [] }; db.users.push(u); }
    if (u.tfa) { const tmp = crypto.randomBytes(16).toString('hex'); tmp2fa.set(tmp, { uid: u.id, exp: Date.now() + 300e3 }); return send({ need2fa: true, tmp }); }
    const token = issue(u, c); save();
    return send({ token, isNew: !u.profileDone, user: pubUser(u) });
  }
  if (m === 'POST' && p === '/api/otp/2fa') {
    if (!limit('2fa:' + c.ip, 8, 900e3)) throw httpErr(429, 'محاولات كثيرة، حاول بعد قليل');
    const t = tmp2fa.get(String(body.tmp || '')); if (!t || t.exp < Date.now()) throw httpErr(401, 'انتهت المهلة، أعد تسجيل الدخول');
    const u = db.users.find(x => x.id === t.uid); if (!u || !pwOk(u, body.password)) throw httpErr(401, 'كلمة المرور غير صحيحة');
    tmp2fa.delete(String(body.tmp)); const token = issue(u, c); save();
    return send({ token, isNew: false, user: pubUser(u) });
  }
  if (p === '/api/users/lookup' && m === 'GET') {
    authUser(req); const t = db.users.find(x => x.profileDone && x.status !== 'banned' && x.username === String(url.searchParams.get('username') || '').toLowerCase());
    if (!t) throw httpErr(404, 'لم يتم العثور على المستخدم');
    const pr = t.prefs || {}; return send({ id: t.bot ? t.id : undefined, vf: t.verified ? 1 : 0, name: t.name, username: t.username, bio: (pr.bio || 'all') == 'all' ? t.bio || '' : '', photo: (pr.pp || 'all') == 'all' ? getImg(t.photo) : '' });
  }
  if (p === '/api/me/prefs' && m === 'PATCH') { const u = authUser(req); u.prefs = sanitizePrefs(body, u.prefs || {}); save(); return send({ user: pubUser(u) }); }
  if (p === '/api/me/2fa' && m === 'POST') {
    const u = authUser(req), pw = String(body.password || '');
    if (pw.length < 4 || pw.length > 64) throw httpErr(400, 'كلمة المرور من 4 إلى 64 حرفاً');
    if (u.tfa) { if (!limit('2fachg:' + u.id, 6, 900e3)) throw httpErr(429, 'محاولات كثيرة'); if (!pwOk(u, body.current)) throw httpErr(403, 'كلمة المرور الحالية غير صحيحة'); }
    const salt = crypto.randomBytes(16).toString('hex'); u.tfa = { salt, hash: pwHash(pw, salt) };
    logChange(u, 'security', u.tfa ? 'تحقق بخطوتين' : '', 'تفعيل/تغيير كلمة المرور', c); save(); return send({ user: pubUser(u) });
  }
  if (p === '/api/me/2fa/disable' && m === 'POST') {
    const u = authUser(req); if (!u.tfa) throw httpErr(400, 'غير مفعّل');
    if (!limit('2fachg:' + u.id, 6, 900e3)) throw httpErr(429, 'محاولات كثيرة'); if (!pwOk(u, body.password)) throw httpErr(403, 'كلمة المرور غير صحيحة');
    u.tfa = null; logChange(u, 'security', 'تحقق بخطوتين', 'تعطيل', c); save(); return send({ user: pubUser(u) });
  }
  if (p === '/api/me/email' && m === 'POST') {
    const u = authUser(req), e = String(body.email || '').trim().toLowerCase();
    if (e && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e)) throw httpErr(400, 'بريد إلكتروني غير صالح');
    if (u.tfa && !pwOk(u, body.password)) throw httpErr(403, 'كلمة المرور غير صحيحة');
    logChange(u, 'security', u.email ? 'بريد' : '', e ? 'تغيير بريد تسجيل الدخول' : 'حذف البريد', c); u.email = e; save(); return send({ user: pubUser(u) });
  }
  if (p === '/api/me/passkey' && m === 'POST') {
    const u = authUser(req), id = body.id === null ? null : String(body.id || '');
    if (id !== null && !/^[A-Za-z0-9_-]{16,512}$/.test(id)) throw httpErr(400, 'مفتاح غير صالح');
    u.pk = id; logChange(u, 'security', '', id ? 'إنشاء مفتاح مرور' : 'حذف مفتاح المرور', c); save(); return send({ user: pubUser(u) });
  }
  if (p === '/api/me/contacts' && m === 'POST') {
    const u = authUser(req), hs = body.hashes;
    if (!Array.isArray(hs) || hs.length > 3000 || !hs.every(x => /^[0-9a-f]{64}$/.test(x))) throw httpErr(400, 'بيانات جهات الاتصال غير صالحة');
    if (!limit('ct:' + u.id, 12, 3600e3)) throw httpErr(429, 'محاولات كثيرة، حاول لاحقاً');
    u.ch = body.add ? [...new Set([...(u.ch || []), ...hs])].slice(0, 3000) : [...new Set(hs)];
    if (u.phone) u.ch = u.ch.filter(x => x !== phHash(u.phone)); save();
    return send({ matches: contactMatches(u), total: u.ch.length });
  }
  if (p === '/api/me/contacts' && m === 'GET') { const u = authUser(req); return send({ matches: contactMatches(u), total: (u.ch || []).length }); }
  if (p === '/api/me/contacts/photo' && m === 'GET') {
    const u = authUser(req), x = db.users.find(y => y.id === url.searchParams.get('id')); if (!x || !x.photo || !canSeePhoto(x, u)) return send({ photo: '' });
    if (!(u.ch || []).includes(phHash(x.phone || '-'))) return send({ photo: '' }); return send({ photo: getImg(x.photo) });
  }
  if (p === '/api/me/contacts' && m === 'DELETE') { const u = authUser(req); u.ch = []; save(); return send({ ok: true }); }
  /* ---- الأشخاص القريبون: اشتراك اختياري، إحداثيات مقرّبة (~1كم)، مسافة تقريبية فقط، نصف قطر محافظة كاملة ---- */
  if (p === '/api/me/nearby' && (m === 'GET' || m === 'POST' || m === 'DELETE')) {
    const u = authUser(req);
    if (m === 'DELETE') { u.near = false; delete u.geo; save(); return send({ on: false, people: [] }); }
    if (m === 'POST') {
      const la = Number(body.lat), lo = Number(body.lng);
      if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) throw httpErr(400, 'الموقع غير صالح');
      if (!limit('nb:' + u.id, 30, 3600e3)) throw httpErr(429, 'محاولات كثيرة، حاول لاحقاً');
      u.geo = { la: Math.round(la * 100) / 100, lo: Math.round(lo * 100) / 100, at: now() }; u.near = true; save();
    }
    if (!u.near || !u.geo) return send({ on: false, people: [] });
    const R = 6371, rad = x => x * Math.PI / 180, bl = x => ((x.prefs || {}).blocked || []);
    const dist = g => { const dl = rad(g.la - u.geo.la), dn = rad(g.lo - u.geo.lo), h = Math.sin(dl / 2) ** 2 + Math.cos(rad(u.geo.la)) * Math.cos(rad(g.la)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
    const people = db.users.filter(x => x.id !== u.id && x.near && x.geo && x.profileDone && (x.status || 'active') !== 'banned' && Date.now() - Date.parse(x.geo.at) < 12 * 3600e3 && !bl(u).some(b => b === x.id || b === x.username) && !bl(x).some(b => b === u.id || b === u.username))
      .map(x => ({ x, d: dist(x.geo) })).filter(o => o.d <= 100).sort((a, b) => a.d - b.d).slice(0, 100)
      .map(o => ({ id: o.x.id, name: o.x.name || '', username: o.x.username || '', km: o.d < 1 ? 0 : o.d <= 10 ? Math.ceil(o.d) : Math.round(o.d / 5) * 5 }));
    return send({ on: true, people });
  }
  if (p === '/api/gifts' && m === 'GET') { const u = authUser(req); return send({ stars: bal(u), gifts: db.gifts.filter(g => g.enabled).sort((x, y) => x.sort - y.sort).map(g => ({ id: g.id, name: g.name, nameEn: g.nameEn, emoji: g.emoji, price: g.price })) }); }
  if (p === '/api/me/gifts/send' && m === 'POST') {
    const u = authUser(req), g = db.gifts.find(x => x.id === body.gift && x.enabled); if (!g) throw httpErr(404, 'الهدية غير متاحة');
    if (bal(u) < g.price) throw httpErr(402, 'رصيد النجوم غير كافٍ');
    const rcp = db.users.find(x => x.id === body.to), toName = rcp ? (rcp.name || '') : String(body.toName || '').slice(0, 60);
    if (rcp && rcp.id === u.id) throw httpErr(400, 'لا يمكنك إرسال هدية لنفسك');
    if (!rcp && !toName) throw httpErr(400, 'حدد المستلم');
    u.stars -= g.price; g.sent = (g.sent || 0) + 1;
    db.giftLog.unshift({ id: rid(), at: now(), from: u.id, fromName: u.name || '', to: rcp ? rcp.id : '', toName, real: !!rcp, gift: g.id, giftName: g.name, emoji: g.emoji, price: g.price }); if (db.giftLog.length > 3000) db.giftLog.length = 3000;
    if (rcp) { rcp.notifs = rcp.notifs || []; rcp.notifs.unshift({ id: rid(), type: 'gift', uid: u.id, name: u.name || '', emoji: g.emoji, gift: g.name, giftEn: g.nameEn, stars: g.price, at: now(), seen: false }); rcp.notifs.length = Math.min(rcp.notifs.length, 50); pushTo(rcp, 'هدية جديدة ' + g.emoji, (u.name || 'أحدهم') + ' أرسل لك ' + g.name); }
    save(); return send({ ok: true, stars: u.stars });
  }
  if (p === '/api/map' && m === 'GET') return send({ token: process.env.MAPBOX_TOKEN || '' });
  if (p === '/api/msgs' && m === 'POST') {
    const u = authUser(req); if (!limit('ms:' + u.id, 60, 60e3)) throw httpErr(429, 'رسائل كثيرة، تمهّل قليلاً');
    if (BOT.enabled) BOT.user();
    const to = db.users.find(x => x.id === String(body.to)), x = String(body.x || '').slice(0, 2000), img = body.img ? String(body.img) : '';
    if (!to || to.id === u.id || to.status === 'banned') throw httpErr(404, 'المستخدم غير موجود');
    if (img && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(img) || img.length > 250000)) throw httpErr(400, 'الصورة غير صالحة أو كبيرة جداً');
    if (!x.trim() && !img) throw httpErr(400, 'رسالة فارغة');
    const msg = { seq: ++db.seq, id: rid(), from: u.id, to: to.id, x, img: undefined, at: now() };
    const blocked = ((to.prefs || {}).blocked || []).includes('u_' + u.id);
    if (!blocked) { if (img) msg.img = putImg(img); db.msgs.push(msg); liveSend(to.id, 'm'); pushTo(to, u.name || 'همسة', x.trim() ? x.slice(0, 120) : '📷 صورة').catch(() => {}); }
    liveSend(u.id, 'm');
    save(); if (!blocked) BOT.onMessage(u, to, msg, req);
    return send({ msg: { id: msg.id, seq: msg.seq, at: msg.at } });
  }
  if (p === '/api/typing' && m === 'POST') { const u = authUser(req); if (limit('ty:' + u.id, 20, 10e3) && db.users.some(x => x.id === body.to)) liveSend(String(body.to), 't', u.id); return send({ ok: true }); }
  if (p === '/api/msgs' && m === 'GET') {
    const u = authUser(req), since = parseInt(url.searchParams.get('since')) || 0;
    if (BOT.enabled) BOT.welcome(u);
    const L = []; for (let i = db.msgs.length - 1; i >= 0 && db.msgs[i].seq > since; i--) { const g = db.msgs[i]; if (g.from === u.id || g.to === u.id) L.unshift(g); }
    const out = L.slice(0, 200).map(g => g.img ? { ...g, img: imgUrl(g.img) } : g), peers = {};
    for (const g of out) { const id = g.from === u.id ? g.to : g.from; if (!peers[id]) { const x = db.users.find(y => y.id === id); if (x) peers[id] = { vf: x.verified ? 1 : 0, name: x.name, username: x.username, hp: x.photo && canSeePhoto(x, u) ? 1 : 0 }; } }
    return send({ msgs: out, peers, more: L.length > out.length });
  }
  if (p === '/api/me/verify' && m === 'POST') {
    const u = authUser(req); if (u.verified) throw httpErr(400, 'حسابك موثّق بالفعل'); if (u.vf && u.vf.st === 'pending') throw httpErr(400, 'طلبك قيد المراجعة');
    if (!limit('vf:' + u.id, 3, 3600e3)) throw httpErr(429, 'محاولات كثيرة، حاول لاحقاً');
    const ok = v => typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(v) && v.length <= 800000;
    if (!ok(body.front) || !ok(body.back)) throw httpErr(400, 'صورة الهوية غير صالحة أو كبيرة جداً');
    const dir = path.join(DATA_DIR, 'ids'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, u.id + '-f.txt'), body.front); fs.writeFileSync(path.join(dir, u.id + '-b.txt'), body.back); qPut('id-' + u.id + '-f', Buffer.from(body.front)); qPut('id-' + u.id + '-b', Buffer.from(body.back));
    u.vf = { st: 'pending', at: now(), img: true }; save(); return send({ ok: true, vst: 'pending' });
  }
  if (p === '/api/me/notifs' && m === 'GET') { const u = authUser(req); return send({ notifs: (u.notifs || []).slice(0, 30) }); }
  if (p === '/api/me/notifs/read' && m === 'POST') { const u = authUser(req); (u.notifs || []).forEach(n => { if (body.all || n.id === body.id) n.seen = true; }); save(); return send({ ok: true }); }
  if (p === '/api/me/push' && m === 'POST') {
    const u = authUser(req), t = String(body.token || ''); if (!/^[A-Za-z0-9_:-]{50,500}$/.test(t)) throw httpErr(400, 'رمز غير صالح');
    u.push = (u.push || []).filter(x => x !== t); if (body.on !== false) u.push.unshift(t); u.push.length = Math.min(u.push.length, 5); save(); return send({ ok: true });
  }
  if (p === '/api/me/push/test' && m === 'POST') {
    const u = authUser(req); if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw httpErr(503, 'خدمة الإشعارات غير مفعّلة على الخادم');
    if (!limit('pt:' + u.id, 5, 600e3)) throw httpErr(429, 'محاولات كثيرة، حاول لاحقاً');
    if (!(u.push || []).length) throw httpErr(400, 'فعّل إشعارات هذا الجهاز أولاً');
    if (!await pushTo(u, 'همسة', 'هذا إشعار تجريبي ✅')) throw httpErr(502, 'تعذّر إرسال الإشعار');
    return send({ ok: true });
  }
  if (p === '/api/me/sessions' && m === 'GET') {
    const u = authUser(req), ch = curTh(req), ttl = ((u.prefs || {}).sessTtl || 0) * 86400e3;
    u.sess = (u.sess || []).filter(x => u.tokens.includes(x.h)); const cs = u.sess.find(x => x.h === ch); if (cs) { cs.last = now(); cs.ip = c.ip || cs.ip; }
    if (ttl) { const drop = u.sess.filter(x => x.h !== ch && Date.now() - new Date(x.last).getTime() > ttl).map(x => x.h); if (drop.length) { u.tokens = u.tokens.filter(t => !drop.includes(t)); u.sess = u.sess.filter(x => !drop.includes(x.h)); } }
    const legacy = u.tokens.filter(t => !u.sess.some(x => x.h === t)).length;
    save(); return send({ sessions: u.sess.map(x => ({ id: x.id, current: x.h === ch, label: x.label, name: x.name, os: x.os, browser: x.browser, ip: x.h === ch ? x.ip : maskIp(x.ip || ''), last: x.last, first: x.first })), legacy });
  }
  if (p === '/api/me/sessions/end' && m === 'POST') {
    const u = authUser(req), ch = curTh(req); u.sess = u.sess || [];
    if (body.others) { u.tokens = u.tokens.filter(t => t === ch); u.sess = u.sess.filter(x => x.h === ch); }
    else { const x = u.sess.find(y => y.id === body.id); if (!x) throw httpErr(404, 'الجلسة غير موجودة'); if (x.h === ch) throw httpErr(400, 'هذه جلستك الحالية'); u.tokens = u.tokens.filter(t => t !== x.h); u.sess = u.sess.filter(y => y !== x); }
    save(); return send({ ok: true });
  }

  /* ===== لوحة التحكم ===== */
  if (m === 'POST' && p === '/api/admin/login') {
    const logIn = (ok, why) => { if (!Array.isArray(db.adminLogins)) db.adminLogins = []; db.adminLogins.unshift({ id: rid(), at: now(), ok, why: why || '', ip: c.ip, device: [c.device, c.os, c.browser].filter(Boolean).join(' · ') || c.ua.slice(0, 80) }); if (db.adminLogins.length > 500) db.adminLogins.length = 500; save(); };
    if (!ADMIN_HASH) throw httpErr(503, 'لم يُضبط رمز دخول اللوحة على الخادم');
    if (!limit('al:' + c.ip, 5, 15 * 60e3)) { logIn(false, 'محظور مؤقتاً بعد محاولات كثيرة'); throw httpErr(429, 'محاولات كثيرة، حاول بعد 15 دقيقة'); }
    if (!safeEq(sha('hamsa-admin:' + normCode(body.code)), ADMIN_HASH)) { logIn(false, 'رمز غير صحيح'); throw httpErr(401, 'رمز الدخول غير صحيح'); }
    const t = crypto.randomBytes(32).toString('hex'); adminSess.set(sha(t), Date.now() + 12 * 3600e3);
    logIn(true); audit('دخول إلى اللوحة', '-', { ip: maskIp(c.ip) });
    return send({ token: t });
  }
  if (p.startsWith('/api/admin/')) {
    adminAuth(req);
    if (m === 'GET' && p === '/api/admin/verify') return send({ list: db.users.filter(x => x.vf).map(x => ({ uid: x.id, name: x.name || '', username: x.username || '', phone: x.phone ? '+964 ' + x.phone : '', st: x.vf.st, at: x.vf.at, note: x.vf.note || '', verified: !!x.verified, hasImg: (x.vf.img !== false && !!x.vf.img) || fs.existsSync(path.join(DATA_DIR, 'ids', x.id + '-f.txt')) })).sort((a, b) => (a.st === 'pending' ? 0 : 1) - (b.st === 'pending' ? 0 : 1) || String(b.at).localeCompare(a.at)) });
    if (m === 'GET' && p === '/api/admin/verify/img') {
      const u = db.users.find(x => x.id === url.searchParams.get('uid')); if (!u) throw httpErr(404, 'غير موجود');
      const rd = async k => { try { return fs.readFileSync(path.join(DATA_DIR, 'ids', u.id + '-' + k + '.txt'), 'utf8'); } catch (e) { const b = await pgBlob('id-' + u.id + '-' + k); return b ? b.toString() : ''; } };
      audit('عرض صور الهوية', u.username || u.id); return send({ front: await rd('f'), back: await rd('b') });
    }
    if (m === 'POST' && p === '/api/admin/verify/decide') {
      const u = db.users.find(x => x.id === body.uid); if (!u || !u.vf) throw httpErr(404, 'غير موجود');
      const im = u.vf.img; if (body.ok) { u.verified = true; u.vf = { st: 'approved', at: now(), img: im }; } else { u.verified = false; u.vf = { st: 'rejected', at: now(), note: String(body.note || '').slice(0, 120), img: im }; }
      audit(body.ok ? 'توثيق حساب' : 'رفض/سحب توثيق', u.username || u.id); save(); liveSend(u.id, 'me');
      pushTo(u, 'همسة', body.ok ? '✅ تم توثيق حسابك' : 'تعذّر توثيق حسابك: ' + (u.vf.note || 'راجع الإعدادات')).catch(() => {}); return send({ ok: true });
    }
    if (m === 'POST' && p === '/api/admin/verify/purge') {
      const u = db.users.find(x => x.id === body.uid); if (!u) throw httpErr(404, 'غير موجود');
      for (const k of ['f', 'b']) { try { fs.unlinkSync(path.join(DATA_DIR, 'ids', u.id + '-' + k + '.txt')); } catch (e) { } qDel('id-' + u.id + '-' + k); } if (u.vf) u.vf.img = false; save();
      audit('حذف صور الهوية', u.username || u.id); return send({ ok: true });
    }
    if (m === 'GET' && p === '/api/admin/stats') {
      const day = 864e5, t0 = new Date(); t0.setHours(0, 0, 0, 0); const days = [...Array(7)].map((_, i) => +t0 - (6 - i) * day);
      const bucket = iso => { const t = +new Date(iso); const i = days.findIndex((d, k) => t >= d && t < d + day); return i; };
      const nu = Array(7).fill(0), nm = Array(7).fill(0), au = days.map(() => new Set());
      db.users.forEach(u => { const i = bucket(u.createdAt); if (i >= 0) nu[i]++; });
      db.msgs.forEach(g => { const i = bucket(g.at); if (i >= 0) { nm[i]++; au[i].add(g.from); } });
      const dayAgo = Date.now() - day;
      return send({ days, newUsers: nu, msgs: nm, senders: au.map(x => x.size), total: db.users.length, done: db.users.filter(u => u.profileDone).length, verified: db.users.filter(u => u.verified).length, pendingVf: db.users.filter(u => u.vf && u.vf.st === 'pending').length, banned: db.users.filter(u => u.status === 'banned').length, watch: db.users.filter(u => u.status === 'watch').length, active24: db.users.filter(u => u.lastSeen && +new Date(u.lastSeen) > dayAgo).length, push: db.users.filter(u => (u.push || []).length).length, msgsTotal: db.msgs.length, imgs: db.msgs.filter(g => g.img).length, chats: new Set(db.msgs.map(g => [g.from, g.to].sort().join())).size });
    }
    if (m === 'POST' && p === '/api/admin/users/verify') {
      const u = db.users.find(x => x.id === body.id); if (!u) throw httpErr(404, 'غير موجود');
      u.verified = !!body.on; if (u.verified) u.vf = { st: 'approved', at: now() }; else if (u.vf) u.vf = { st: 'rejected', at: now(), note: 'سُحب التوثيق' };
      audit(u.verified ? 'توثيق حساب (مباشر)' : 'سحب توثيق', u.username || u.id); save(); liveSend(u.id, 'me'); return send({ ok: true });
    }
    if (m === 'POST' && p === '/api/admin/broadcast') {
      const title = String(body.title || '').trim().slice(0, 60) || 'همسة', text = String(body.body || '').trim().slice(0, 200);
      if (!text) throw httpErr(400, 'اكتب نص الإشعار');
      if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw httpErr(503, 'خدمة الإشعارات غير مفعّلة على الخادم');
      if (!limit('bc', 3, 3600e3)) throw httpErr(429, 'الحد 3 إشعارات عامة في الساعة');
      const to = db.users.filter(u => (u.push || []).length && u.status !== 'banned'); let n = 0;
      audit('إشعار عام', title + ': ' + text.slice(0, 40), { count: to.length });
      for (const u of to) { try { if (await pushTo(u, title, text)) n++; } catch (e) { } }
      save(); return send({ ok: true, sent: n, targets: to.length });
    }
    if (m === 'GET' && p === '/api/admin/users') return send({ users: db.users.map(u => Object.assign(adminUser(u), { stars: bal(u) })), max: MAX_CHANGES });
    if (m === 'GET' && p === '/api/admin/changes') {
      const uid = url.searchParams.get('uid');
      const l = db.changes.filter(x => !uid || x.uid === uid).slice(0, 500).map(x => { const u = db.users.find(y => y.id === x.uid) || {}; return { id: x.id, uid: x.uid, name: u.name || '—', username: u.username || '', field: x.field, old: maskVal(x.field, x.old), new: maskVal(x.field, x.new), at: x.at, ip: maskIp(x.ip), device: x.device }; });
      return send({ changes: l });
    }
    if (m === 'POST' && p === '/api/admin/reveal') {
      const u = db.users.find(x => x.id === body.id); if (!u) throw httpErr(404, 'الحساب غير موجود');
      const dec = String(body.decision || '').trim(), auth = String(body.authority || '').trim();
      if (dec.length < 4 || !auth) throw httpErr(400, 'أدخل رقم القرار والجهة المصدِرة');
      audit('كشف بيانات حساب بقرار ' + dec, '@' + (u.username || u.id), { authority: auth, duration: body.duration || '' });
      return send({ phone: '+964 ' + u.phone.slice(0, 3) + ' ' + u.phone.slice(3, 6) + ' ' + u.phone.slice(6), ips: u.ips, devices: u.devices });
    }
    if (m === 'POST' && p === '/api/admin/users/status') {
      const u = db.users.find(x => x.id === body.id); if (!u) throw httpErr(404, 'الحساب غير موجود');
      if (!['active', 'watch', 'banned'].includes(body.status)) throw httpErr(400, 'حالة غير صالحة');
      u.status = body.status; if (body.status === 'banned') u.tokens = []; save();
      audit({ banned: 'حظر', watch: 'مراقبة', active: 'استعادة' }[body.status], '@' + (u.username || u.id));
      return send({ ok: true });
    }
    if (m === 'GET' && p === '/api/admin/backups') return send({ list: bkList(), next: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1)).toISOString() });
    if (m === 'POST' && p === '/api/admin/backups') { if (!limit('bk:man', 6, 3600e3)) throw httpErr(429, 'محاولات كثيرة، حاول لاحقاً'); const b = bkMake('manual'); audit('نسخة احتياطية يدوية', b.name); return send({ ok: true, backup: b }); }
    if (m === 'GET' && p === '/api/admin/backups/download') {
      const n = String(url.searchParams.get('name') || ''); if (!/^(auto|manual)-[0-9T-]+\.json\.gz$/.test(n)) throw httpErr(400, 'اسم غير صالح');
      let buf; try { buf = fs.readFileSync(path.join(BK_DIR, n)); } catch (e) { throw httpErr(404, 'النسخة غير موجودة'); }
      audit('تنزيل نسخة احتياطية', n); res.writeHead(200, { 'content-type': 'application/gzip', 'content-disposition': 'attachment; filename="hamsa-' + n + '"', 'content-length': buf.length, 'cache-control': 'no-store' }); return res.end(buf);
    }
    if (m === 'GET' && p === '/api/admin/settings') return send({ demoOff: db.demoOff !== false });
    if (m === 'POST' && p === '/api/admin/demo') { db.demoOff = !!body.off; audit(db.demoOff ? 'حذف البيانات التجريبية من اللوحة' : 'استعادة البيانات التجريبية', '-'); save(); return send({ demoOff: db.demoOff }); }
    if (m === 'GET' && p === '/api/admin/gifts') return send({ gifts: db.gifts.slice().sort((x, y) => x.sort - y.sort), log: db.giftLog.slice(0, 200), stats: { sent: db.giftLog.length, stars: db.giftLog.reduce((a, x) => a + x.price, 0) }, welcome: welcomeStars() });
    if (m === 'POST' && p === '/api/admin/gifts') {
      const name = String(body.name || '').trim().slice(0, 30), emoji = String(body.emoji || '').trim().slice(0, 8), price = Number(body.price);
      if (!name || !emoji || !Number.isInteger(price) || price < 1 || price > 1000000) throw httpErr(400, 'أدخل الاسم والرمز وسعراً صحيحاً بالنجوم');
      let g = db.gifts.find(x => x.id === body.id);
      if (!g) { g = { id: rid().slice(0, 8), sent: 0, sort: db.gifts.reduce((a, x) => Math.max(a, x.sort), 0) + 1 }; db.gifts.push(g); }
      Object.assign(g, { name, nameEn: String(body.nameEn || '').trim().slice(0, 30) || name, emoji, price, enabled: body.enabled !== false });
      if (Number.isInteger(body.sort)) g.sort = body.sort; audit('حفظ هدية ' + emoji + ' ' + name, price + ' نجمة'); save(); return send({ ok: true });
    }
    if (m === 'POST' && p === '/api/admin/gifts/delete') { const i = db.gifts.findIndex(x => x.id === body.id); if (i < 0) throw httpErr(404, 'غير موجودة'); const g = db.gifts.splice(i, 1)[0]; audit('حذف هدية ' + g.emoji + ' ' + g.name); save(); return send({ ok: true }); }
    if (m === 'POST' && p === '/api/admin/stars') {
      const u = db.users.find(x => x.id === body.uid), d = Number(body.delta); if (!u) throw httpErr(404, 'الحساب غير موجود');
      if (!Number.isInteger(d) || !d || Math.abs(d) > 1000000) throw httpErr(400, 'أدخل عدداً صحيحاً من النجوم');
      u.stars = Math.max(0, bal(u) + d); audit((d > 0 ? 'منح ' : 'خصم ') + Math.abs(d) + ' نجمة', '@' + (u.username || u.id)); save(); return send({ ok: true, stars: u.stars });
    }
    if (m === 'POST' && p === '/api/admin/stars/welcome') { const n = Number(body.n); if (!Number.isInteger(n) || n < 0 || n > 100000) throw httpErr(400, 'رقم غير صالح'); db.welcomeStars = n; audit('هدية النجوم للمستخدمين الجدد', n + ' نجمة'); save(); return send({ ok: true }); }
    if (m === 'GET' && p === '/api/admin/logins') return send({ list: (db.adminLogins || []).slice(0, 200) });
    if (m === 'GET' && p === '/api/admin/audit') return send({ audit: db.audit.slice(0, 300) });
    if (m === 'GET' && p === '/api/admin/wa') { const w = db.wa; return send({ enabled: w.enabled, provider: w.provider, url: w.url, keyMask: w.key ? w.key.slice(0, 4) + '••••••••' + w.key.slice(-4) : '', hasKey: !!w.key, sender: w.sender, otp: w.otp, log: db.waLog.slice(0, 30) }); }
    if (m === 'PUT' && p === '/api/admin/wa') {
      const w = db.wa;
      if (body.url !== undefined) { const u = String(body.url).trim(); if (u && !/^https:\/\/[^\s]+$/i.test(u)) throw httpErr(400, 'الرابط يجب أن يبدأ بـ https://'); w.url = u; }
      if (['wpsender', 'ultramsg'].includes(body.provider)) w.provider = body.provider;
      if (body.key) w.key = String(body.key).trim();
      if (body.sender !== undefined) w.sender = String(body.sender).trim().slice(0, 20);
      if (body.enabled !== undefined) w.enabled = !!body.enabled;
      if (body.otp !== undefined) w.otp = !!body.otp;
      save(); audit('تعديل إعدادات بوابة واتساب', w.provider);
      return send({ ok: true });
    }
    if (m === 'POST' && p === '/api/admin/wa/test') {
      const to = String(body.to || '').replace(/\D/g, '').replace(/^0/, '').replace(/^964/, '');
      if (!validPhone(to)) throw httpErr(400, 'رقم غير صالح');
      await sendWA('964' + to, String(body.message || 'رسالة اختبار من لوحة تحكم همسة').slice(0, 500));
      audit('رسالة اختبار واتساب', maskPhone(to)); return send({ ok: true });
    }
    throw httpErr(404, 'غير موجود');
  }
  throw httpErr(404, 'غير موجود');
}

/* ---------- HTTP ---------- */
function json(res, s, o) { const b = JSON.stringify(o); res.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(b); }
const FILES = { '/': ['index.html', 'text/html; charset=utf-8'], '/oauth-cb': ['oauth-cb.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/settings.js': ['settings.js', 'text/javascript; charset=utf-8'], '/themes.js': ['themes.js', 'text/javascript; charset=utf-8'], '/security.js': ['security.js', 'text/javascript; charset=utf-8'], '/contacts.js': ['contacts.js', 'text/javascript; charset=utf-8'], '/chat.js': ['chat.js', 'text/javascript; charset=utf-8'], '/msgs.js': ['msgs.js', 'text/javascript; charset=utf-8'], '/verify.js': ['verify.js', 'text/javascript; charset=utf-8'], '/maps.js': ['maps.js', 'text/javascript; charset=utf-8'],
  '/gifts.js': ['gifts.js', 'text/javascript; charset=utf-8'], '/nearby.js': ['nearby.js', 'text/javascript; charset=utf-8'], '/thumbs.js': ['thumbs.js', 'text/javascript; charset=utf-8'],
  '/vendor/pdf.min.mjs': ['vendor/pdf.min.mjs', 'text/javascript; charset=utf-8'], '/vendor/pdf.worker.min.mjs': ['vendor/pdf.worker.min.mjs', 'text/javascript; charset=utf-8'], '/vendor/jszip.min.js': ['vendor/jszip.min.js', 'text/javascript; charset=utf-8'], '/i18n.js': ['i18n.js', 'text/javascript; charset=utf-8'], '/i18n-en.js': ['i18n-en.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'], '/admin': ['admin/index.html', 'text/html; charset=utf-8'], '/admin/': ['admin/index.html', 'text/html; charset=utf-8'], '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json; charset=utf-8'], '/sw.js': ['sw.js', 'text/javascript; charset=utf-8'], '/icons/icon-180.png': ['icons/icon-180.png', 'image/png'], '/icons/favicon-32.png': ['icons/favicon-32.png', 'image/png'], '/icons/icon-192.png': ['icons/icon-192.png', 'image/png'], '/icons/icon-512.png': ['icons/icon-512.png', 'image/png'], '/icons/icon-maskable-512.png': ['icons/icon-maskable-512.png', 'image/png'], '/.well-known/assetlinks.json': ['.well-known/assetlinks.json', 'application/json; charset=utf-8'] };
const PERMS = 'microphone=(self), camera=(self), geolocation=(self), notifications=(self), clipboard-write=(self), fullscreen=(self), autoplay=(self)';
/* ---- البث اللحظي (SSE): الرسائل والكتابة تصل فور حدوثها بدل الاستطلاع الدوري ---- */
const LIVE = new Map();
function liveSend(uid, ev, data) { const set = LIVE.get(uid); if (!set) return; for (const r of set) { try { r.write('event: ' + ev + '\ndata: ' + (data || '1') + '\n\n'); } catch (e) { } } }
function liveStream(req, res) {
  let u; try { u = authUser(req); } catch (e) { return json(res, 401, { error: 'غير مصرح' }); }
  let set = LIVE.get(u.id); if (!set) LIVE.set(u.id, set = new Set());
  if (set.size >= 5) { const old = set.values().next().value; try { old.end(); } catch (e) { } set.delete(old); }
  req.socket.setTimeout(0); req.socket.setNoDelay(true);
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', 'x-content-type-options': 'nosniff' });
  res.write('retry: 2000\n\nevent: ready\ndata: 1\n\n'); set.add(res);
  const hb = setInterval(() => { try { res.write(': ping\n\n'); } catch (e) { } }, 20000);
  req.on('close', () => { clearInterval(hb); set.delete(res); if (!set.size) LIVE.delete(u.id); });
}

/* ---- النسخ الاحتياطي: تلقائي كل شهر + يدوي من اللوحة ---- */
const BK_DIR = path.join(DATA_DIR, 'backups'), BK_KEEP_AUTO = 12, BK_KEEP_MAN = 10;
try { fs.mkdirSync(BK_DIR, { recursive: true }); } catch (e) { }
const bkInfo = n => { const f = path.join(BK_DIR, n), st = fs.statSync(f); return { name: n, kind: n.startsWith('auto-') ? 'auto' : 'manual', size: st.size, at: st.mtime.toISOString() }; };
const bkList = () => { try { return fs.readdirSync(BK_DIR).filter(n => /^(auto|manual)-[0-9T-]+\.json\.gz$/.test(n)).map(bkInfo).sort((a, b) => b.at.localeCompare(a.at)); } catch (e) { return []; } };
function bkMake(kind) {
  const d = new Date(), ym = d.toISOString().slice(0, 7), stamp = kind === 'auto' ? ym : d.toISOString().slice(0, 16).replace(/[:]/g, '');
  const name = kind + '-' + stamp + '.json.gz', f = path.join(BK_DIR, name), t = f + '.tmp';
  const snap = JSON.stringify({ app: 'hamsa', at: d.toISOString(), kind, counts: { users: db.users.length, msgs: db.msgs.length }, db });
  fs.writeFileSync(t, zlib.gzipSync(snap, { level: 9 })); fs.renameSync(t, f);
  for (const k of ['auto', 'manual']) { const old = bkList().filter(x => x.kind === k).slice(k === 'auto' ? BK_KEEP_AUTO : BK_KEEP_MAN); for (const o of old) try { fs.unlinkSync(path.join(BK_DIR, o.name)); } catch (e) { } }
  return bkInfo(name);
}
function bkAuto() {
  try {
    const ym = new Date().toISOString().slice(0, 7);
    if (bkList().some(x => x.kind === 'auto' && x.name === 'auto-' + ym + '.json.gz')) return;
    const b = bkMake('auto'); audit('نسخة احتياطية شهرية تلقائية', b.name); console.log('backup', b.name, b.size);
  } catch (e) { console.error('backup failed', e.message); }
}
setTimeout(bkAuto, 60e3).unref(); setInterval(bkAuto, 6 * 3600e3).unref();

/* ---- ملفات مؤقتة للفتح عبر تطبيقات الهاتف (PDF/Word/Excel): رابط عشوائي غير قابل للتخمين، يُحذف بعد 24 ساعة ---- */
const UP_DIR = path.join(DATA_DIR, 'files'), UP_MAX = 25 * 1048576, UP_TTL = 24 * 3600e3;
const MIMES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8', zip: 'application/zip', rar: 'application/vnd.rar', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', mp4: 'video/mp4' };
try { fs.mkdirSync(UP_DIR, { recursive: true }); } catch (e) { }
setInterval(() => { try { for (const n of fs.readdirSync(UP_DIR)) { const f = path.join(UP_DIR, n); if (Date.now() - fs.statSync(f).mtimeMs > UP_TTL) fs.unlinkSync(f); } } catch (e) { } }, 3600e3).unref();
function fileUpload(req, res, url) {
  let u; try { u = authUser(req); } catch (e) { return json(res, 401, { error: 'غير مصرح' }); }
  if (!limit('up:' + u.id, 60, 3600e3)) return json(res, 429, { error: 'محاولات كثيرة، حاول لاحقاً' });
  const chunks = []; let n = 0, big = false;
  req.on('data', d => { n += d.length; if (n > UP_MAX) { big = true; req.destroy(); } else chunks.push(d); });
  req.on('end', () => {
    if (big) return; const name = String(url.searchParams.get('name') || 'file').replace(/[\\/\u0000-\u001f"<>|?*:]/g, '_').slice(0, 120) || 'file';
    const ext = (name.split('.').pop() || '').toLowerCase(), type = MIMES[ext]; if (!type) return json(res, 400, { error: 'نوع الملف غير مدعوم' });
    const id = crypto.randomBytes(18).toString('hex'); fs.writeFile(path.join(UP_DIR, id + '.' + ext), Buffer.concat(chunks), e => { if (e) return json(res, 500, { error: 'تعذّر الحفظ' }); json(res, 200, { url: '/f/' + id + '.' + ext + '/' + encodeURIComponent(name), type }); });
  });
}
function fileDownload(res, url) {
  const m = /^\/f\/([0-9a-f]{36}\.[a-z0-9]{2,5})\/(.+)$/.exec(url.pathname); if (!m) { res.writeHead(404); return res.end('Not found'); }
  const ext = m[1].split('.')[1], f = path.join(UP_DIR, m[1]);
  fs.readFile(f, (e, d) => {
    if (e || !MIMES[ext]) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    let nm = 'file.' + ext; try { nm = decodeURIComponent(m[2]); } catch (x) { }
    res.writeHead(200, { 'content-type': MIMES[ext], 'content-length': d.length, 'content-disposition': "inline; filename*=UTF-8''" + encodeURIComponent(nm), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "sandbox; default-src 'none'" });
    res.end(d);
  });
}

/* ===== وسائط دائمة (صور الرسائل والملفات الشخصية) خارج db.json ===== */
const MEDIA_DIR = path.join(DATA_DIR, 'media'), MEXT = { jpeg: 'jpg', png: 'png', webp: 'webp' }, MCT = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
try { fs.mkdirSync(MEDIA_DIR, { recursive: true }); } catch (e) { }
function putImg(d) {
  const k = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(d || ''); if (!k) return null;
  const f = crypto.randomBytes(18).toString('hex') + '.' + MEXT[k[1]], buf = Buffer.from(k[2], 'base64'); fs.writeFileSync(path.join(MEDIA_DIR, f), buf); qPut(f, buf); return 'm:' + f;
}
const IMC = new Map();
function getImg(ref) {
  if (!ref || !ref.startsWith('m:')) return ref || ''; let v = IMC.get(ref); if (v !== undefined) return v;
  try { const e = ref.split('.').pop(); v = 'data:' + MCT[e] + ';base64,' + fs.readFileSync(path.join(MEDIA_DIR, ref.slice(2))).toString('base64'); } catch (e) { v = ''; }
  if (IMC.size > 300) IMC.delete(IMC.keys().next().value); IMC.set(ref, v); return v;
}
const imgUrl = ref => ref && ref.startsWith('m:') ? '/m/' + ref.slice(2) : ref;
function dropImg(ref) { if (ref && ref.startsWith('m:')) { IMC.delete(ref); fs.unlink(path.join(MEDIA_DIR, ref.slice(2)), () => { }); qDel(ref.slice(2)); } }
function mediaGet(res, url) {
  const m = /^\/m\/([0-9a-f]{36}\.(jpg|png|webp))$/.exec(url.pathname); if (!m) { res.writeHead(404); return res.end('Not found'); }
  const out = d => { res.writeHead(200, { 'content-type': MCT[m[2]], 'content-length': d.length, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' }); res.end(d); };
  fs.readFile(path.join(MEDIA_DIR, m[1]), async (e, d) => {
    if (!e) return out(d);
    const b = await pgBlob(m[1]); if (!b) { res.writeHead(404); return res.end('Not found'); }
    fs.writeFile(path.join(MEDIA_DIR, m[1]), b, () => { }); out(b);
  });
}
function migrateMedia() { let n = 0; for (const u of db.users) if (u.photo && u.photo.startsWith('data:')) { const r = putImg(u.photo); if (r) { u.photo = r; n++; } } for (const g of db.msgs) if (g.img && g.img.startsWith('data:')) { const r = putImg(g.img); if (r) { g.img = r; n++; } } if (n) { console.log('media migrated', n); flush(); } }

const BOT = require('./bots')({ db, save, rid, now, liveSend, putImg, getImg, limit, DATA_DIR, qPut, qDel, pgBlob }); /* بوتات همسة: تحميل المقاطع، شرح الصور، المحاضرات */
const srv = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if ((req.method === 'GET' || req.method === 'HEAD') && (url.pathname.startsWith('/v/') || url.pathname.startsWith('/l/'))) return BOT.serve(req, res, url);
  if (req.method === 'GET' && url.pathname === '/api/stream') return liveStream(req, res);
  if (req.method === 'POST' && url.pathname === '/upload') return fileUpload(req, res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/f/')) return fileDownload(res, url);
  if (req.method === 'GET' && url.pathname.startsWith('/m/')) return mediaGet(res, url);
  if (url.pathname.startsWith('/api/')) {
    let raw = '', big = false;
    req.on('data', d => { raw += d; if (raw.length > (url.pathname === '/api/me/verify' ? 1800000 : 300000)) { big = true; req.destroy(); } });
    req.on('end', async () => {
      if (big) return;
      try { let body = {}; if (raw) { try { body = JSON.parse(raw); } catch (e) { throw httpErr(400, 'طلب غير صالح'); } } await handleApi(req, res, url, body); }
      catch (e) { if (!e.status) console.error(e); json(res, e.status || 500, { error: e.status ? e.message : 'خطأ في الخادم' }); }
    });
    return;
  }
  const f = FILES[url.pathname];
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, f[0]), (e, d) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    const h = { 'content-type': f[1], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'permissions-policy': PERMS };
    if (f[0].endsWith('.html')) h['accept-ch'] = 'Sec-CH-UA-Model, Sec-CH-UA-Platform, Sec-CH-UA-Platform-Version';
    if (f[0].startsWith('admin')) { h['x-robots-tag'] = 'noindex'; h['cache-control'] = 'no-store'; h['x-frame-options'] = 'DENY'; }
    if (!f[0].startsWith('admin')) {
      h.etag = '"' + crypto.createHash('md5').update(d).digest('hex') + '"';
      if (req.headers['if-none-match'] === h.etag) { res.writeHead(304, h); return res.end(); }
    }
    h.vary = 'accept-encoding';
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { d = zlib.gzipSync(d); h['content-encoding'] = 'gzip'; }
    res.writeHead(200, h); res.end(d);
  });
});
async function start() {
  if (PGC) {
    for (let i = 1; ; i++) { try { await pgInit(); break; } catch (e) { console.error('postgres init failed (' + i + '):', e.message); if (i >= 10) process.exit(1); await new Promise(r => setTimeout(r, 3000)); } }
    for (const u of db.users) if (u.photo && u.photo.startsWith('m:') && !fs.existsSync(path.join(MEDIA_DIR, u.photo.slice(2)))) { const b = await pgBlob(u.photo.slice(2)); if (b) fs.writeFileSync(path.join(MEDIA_DIR, u.photo.slice(2)), b); }
  }
  migrateMedia();
  if (BOT.enabled) BOT.user();
  srv.listen(PORT, '0.0.0.0', () => console.log('hamsa on', PORT, PGC ? '(postgres)' : '(file db)'));
}
start();
