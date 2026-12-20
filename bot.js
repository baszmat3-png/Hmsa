'use strict';
/* بوت «محمّل المقاطع» داخل همسة
 * يرسل المستخدم رابطاً إلى البوت، فيحمّل المقطع بواسطة yt-dlp ويرد برابط مشاهدة/تنزيل مؤقت.
 * المتطلبات على الخادم: yt-dlp (+ ffmpeg لدمج الصوت والصورة وتحويل MP3). بدون مكتبات npm.
 * متغيرات البيئة (كلها اختيارية):
 *   BOT_DL=0            تعطيل البوت بالكامل
 *   YTDLP_BIN, FFMPEG_BIN  مسار الأدوات (الافتراضي yt-dlp / ffmpeg)
 *   PUBLIC_URL          عنوان موقع همسة العلني (مثل https://hamsa.example.com) لبناء الروابط
 *   BOT_MAX_MB=100      أقصى حجم للملف
 *   BOT_MAX_MIN=30      أقصى مدة للمقطع بالدقائق
 *   BOT_TTL_H=6         مدة بقاء الملف على الخادم بالساعات
 *   BOT_PARALLEL=2      عدد التحميلات المتزامنة
 *   BOT_PER_USER=6      عدد الطلبات لكل مستخدم كل 10 دقائق
 *   BOT_MAX_DISK_MB=2048 سقف مساحة الملفات المؤقتة
 *   BOT_BLOCK=a.com,b.org  نطاقات ممنوعة
 *   BOT_ALLOW=a.com,b.org  إن وُضعت فلا يُسمح إلا بهذه النطاقات
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const { spawn } = require('child_process');

module.exports = function (ctx) {
  const { db, save, rid, now, liveSend, putImg, limit, DATA_DIR } = ctx;
  const ENABLED = process.env.BOT_DL !== '0';
  const YT = process.env.YTDLP_BIN || 'yt-dlp', FF = process.env.FFMPEG_BIN || 'ffmpeg';
  const PUBLIC = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const MAX_MB = +process.env.BOT_MAX_MB || 100, MAX_MIN = +process.env.BOT_MAX_MIN || 30;
  const TTL = (+process.env.BOT_TTL_H || 6) * 3600e3, PAR = +process.env.BOT_PARALLEL || 2;
  const PER_USER = +process.env.BOT_PER_USER || 6, DISK_MAX = (+process.env.BOT_MAX_DISK_MB || 2048) * 1048576;
  const list = v => String(v || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const BLOCK = list(process.env.BOT_BLOCK), ALLOW = list(process.env.BOT_ALLOW);
  const DIR = path.join(DATA_DIR, 'botdl'), JOBS = path.join(DIR, 'tmp');
  const BOT_ID = 'hamsa-bot-dl', BOT_USERNAME = 'dl_bot';
  try { fs.mkdirSync(JOBS, { recursive: true }); } catch (e) { }

  /* ---------- حساب البوت (يُنشأ عند الحاجة) ---------- */
  function user() {
    let b = db.users.find(x => x.id === BOT_ID);
    if (!b) {
      b = { id: BOT_ID, phone: 'bot', name: 'محمّل المقاطع', username: BOT_USERNAME, bio: 'أرسل لي رابط فيديو وسأحمّله لك 🎬', photo: '', status: 'active', createdAt: now(), profileDone: true, verified: true, bot: true, cnt: { username: 0, phone: 0 }, devices: [], ips: [], tokens: [], prefs: {} };
      db.users.push(b); save();
    }
    return b;
  }
  const isBot = u => !!u && u.id === BOT_ID;

  /* ---------- إرسال رسالة من البوت ---------- */
  function say(to, x, extra) {
    const m = Object.assign({ seq: ++db.seq, id: rid(), from: BOT_ID, to: to.id, x: String(x).slice(0, 2000), img: undefined, at: now() }, extra || {});
    db.msgs.push(m); liveSend(to.id, 'm'); save(); return m;
  }
  const HELP = 'مرحباً! أنا بوت تحميل المقاطع 🎬\n\n' +
    '• أرسل لي رابط فيديو وسأحمّله لك.\n' +
    '• لتحميل الصوت فقط (MP3): اكتب «صوت» قبل الرابط.\n' +
    '• الحد الأقصى: ' + MAX_MB + ' ميغابايت و' + MAX_MIN + ' دقيقة، وتُحذف الملفات بعد ' + Math.round(TTL / 3600e3) + ' ساعات.\n\n' +
    'حمّل فقط ما يحق لك استخدامه، والتزم بشروط الموقع المصدر وحقوق أصحاب المحتوى.';
  /* رسالة ترحيب تُرسل مرة واحدة لكل مستخدم فيظهر البوت في قائمة المحادثات */
  function welcome(u) {
    if (!ENABLED || u.id === BOT_ID || u.botWelcomed || !u.profileDone) return;
    user(); u.botWelcomed = true; say(u, HELP);
  }

  /* ---------- التحقق من الرابط (منع الوصول للشبكة الداخلية) ---------- */
  const URL_RE = /https?:\/\/[^\s<>"'،؛]+/i;
  function privIp(ip) {
    if (net.isIPv6(ip)) { const l = ip.toLowerCase(); if (l === '::1' || l === '::' || l.startsWith('fe80') || l.startsWith('fc') || l.startsWith('fd')) return true; const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(l); return m ? privIp(m[1]) : false; }
    const p = ip.split('.').map(Number); if (p.length !== 4) return true;
    return p[0] === 10 || p[0] === 127 || p[0] === 0 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || p[0] >= 224;
  }
  async function checkUrl(raw) {
    let u; try { u = new URL(raw); } catch (e) { throw new Error('الرابط غير صالح'); }
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error('الرابط غير صالح');
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !(h.includes('.') || net.isIP(h))) throw new Error('هذا الرابط غير مسموح');
    const on = d => h === d || h.endsWith('.' + d);
    if (BLOCK.some(on)) throw new Error('هذا الموقع غير مدعوم في البوت');
    if (ALLOW.length && !ALLOW.some(on)) throw new Error('هذا الموقع غير مسموح به في البوت');
    let addrs; try { addrs = net.isIP(h) ? [{ address: h }] : await dns.lookup(h, { all: true }); } catch (e) { throw new Error('تعذّر الوصول للموقع'); }
    if (!addrs.length || addrs.some(a => privIp(a.address))) throw new Error('هذا الرابط غير مسموح');
    return u.href;
  }

  /* ---------- طابور التحميل ---------- */
  let running = 0; const queue = [], active = new Set();
  function enqueue(fn) { return new Promise((ok, no) => { queue.push({ fn, ok, no }); pump(); }); }
  function pump() { while (running < PAR && queue.length) { const j = queue.shift(); running++; j.fn().then(j.ok, j.no).finally(() => { running--; pump(); }); } }

  function run(bin, args, ms) {
    return new Promise((ok, no) => {
      const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = '';
      const t = setTimeout(() => { p.kill('SIGKILL'); no(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })); }, ms);
      p.stdout.on('data', d => { if (out.length < 4e6) out += d; }); p.stderr.on('data', d => { if (err.length < 2e4) err += d; });
      p.on('error', e => { clearTimeout(t); no(Object.assign(e, { code: e.code === 'ENOENT' ? 'NOBIN' : e.code })); });
      p.on('close', c => { clearTimeout(t); c === 0 ? ok({ out, err }) : no(Object.assign(new Error(err.slice(-400)), { code: 'EXIT', err })); });
    });
  }
  function reason(e) {
    const s = String((e && (e.err || e.message)) || '').toLowerCase();
    if (e && e.code === 'NOBIN') return 'أداة التحميل غير مثبّتة على الخادم';
    if (e && e.code === 'TIMEOUT') return 'استغرق التحميل وقتاً طويلاً وتم إيقافه';
    if (/unsupported url/.test(s)) return 'هذا الرابط غير مدعوم';
    if (/larger than max-filesize|file is larger/.test(s)) return 'الملف أكبر من الحد المسموح (' + MAX_MB + ' ميغابايت)';
    if (/does not pass filter|duration/.test(s)) return 'المقطع أطول من الحد المسموح (' + MAX_MIN + ' دقيقة)';
    if (/private|sign in|login|members|age|confirm your age|cookies/.test(s)) return 'المقطع خاص أو يتطلب تسجيل دخول';
    if (/geo|not available in your country|blocked/.test(s)) return 'المقطع غير متاح في منطقة الخادم';
    if (/drm|protected/.test(s)) return 'المقطع محمي ولا يمكن تحميله';
    if (/no video|not a video|no formats/.test(s)) return 'لم أجد فيديو في هذا الرابط';
    return 'تعذّر تحميل هذا الرابط';
  }

  async function download(url, audio, jobId) {
    const base = path.join(JOBS, jobId);
    const common = ['--ignore-config', '--no-playlist', '--no-warnings', '--no-progress', '--restrict-filenames', '--max-filesize', MAX_MB + 'M', '--match-filter', 'duration<=?' + MAX_MIN * 60, '--socket-timeout', '20', '--retries', '2', '--no-exec'];
    const fmt = audio ? ['-x', '--audio-format', 'mp3', '--audio-quality', '5', '-f', 'ba/b']
      : ['-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/bv*[height<=720]+ba/b[height<=720]/b', '--merge-output-format', 'mp4'];
    const args = [...common, ...fmt, '--write-thumbnail', '--convert-thumbnails', 'jpg', '-o', base + '.%(ext)s', '-o', 'thumbnail:' + base + '_t.%(ext)s', '-J', '--no-simulate', '--', url];
    const { out } = await run(YT, args, 6 * 60e3);
    let info = {}; try { info = JSON.parse(out); } catch (e) { }
    const files = fs.readdirSync(JOBS).filter(n => n.startsWith(jobId));
    const media = files.find(n => !n.startsWith(jobId + '_t') && /\.(mp4|mkv|webm|mp3|m4a|mov)$/i.test(n));
    if (!media) throw Object.assign(new Error('no output'), { code: 'EXIT', err: 'no video' });
    const thumb = files.find(n => n.startsWith(jobId + '_t') && /\.jpe?g$/i.test(n));
    return { info, media: path.join(JOBS, media), thumb: thumb ? path.join(JOBS, thumb) : '' };
  }

  /* مصغّرة JPEG خفيفة (<200KB) لإرفاقها بالرد؛ تُهمَل إن لم تتوفر */
  async function smallThumb(file) {
    if (!file) return null;
    const out = file + '.s.jpg';
    try { await run(FF, ['-y', '-loglevel', 'error', '-i', file, '-vf', 'scale=480:-2', '-q:v', '6', out], 20e3); } catch (e) { return null; }
    try { const b = fs.readFileSync(out); return b.length < 190000 ? 'data:image/jpeg;base64,' + b.toString('base64') : null; } catch (e) { return null; }
  }

  const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' ميغابايت' : Math.max(1, Math.round(b / 1024)) + ' كيلوبايت';
  const fmtDur = s => { s = Math.round(s || 0); if (!s) return ''; const m = Math.floor(s / 60), r = s % 60; return m + ':' + String(r).padStart(2, '0'); };
  const MT = { mp4: 'video/mp4', mkv: 'video/x-matroska', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', mov: 'video/quicktime' };
  const mediaUrl = (name, origin) => (PUBLIC || origin || '') + '/v/' + name;
  const originOf = req => { try { const h = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim(), p = String(req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')).split(',')[0].trim(); return /^[a-z0-9.\-:\[\]]+$/i.test(h) && /^https?$/.test(p) ? p + '://' + h : ''; } catch (e) { return ''; } };

  function sweep() {
    try {
      const now0 = Date.now(); let files = [];
      for (const d of [DIR, JOBS]) for (const n of fs.readdirSync(d)) { const f = path.join(d, n), st = fs.statSync(f); if (st.isFile()) files.push({ f, t: st.mtimeMs, s: st.size, tmp: d === JOBS }); }
      for (const x of files) if (now0 - x.t > (x.tmp ? 3600e3 : TTL)) { try { fs.unlinkSync(x.f); } catch (e) { } x.gone = true; }
      files = files.filter(x => !x.gone).sort((a, b) => a.t - b.t);
      let tot = files.reduce((a, x) => a + x.s, 0);
      for (const x of files) { if (tot <= DISK_MAX) break; try { fs.unlinkSync(x.f); tot -= x.s; } catch (e) { } }
    } catch (e) { }
  }
  setInterval(sweep, 10 * 60e3).unref(); setTimeout(sweep, 5e3).unref();

  /* ---------- معالجة رسالة مرسلة إلى البوت ---------- */
  async function handle(u, msg, origin) {
    const text = String(msg.x || '').trim();
    if (!ENABLED) return say(u, 'البوت متوقف مؤقتاً.');
    const mUrl = URL_RE.exec(text);
    if (!mUrl) return say(u, /^\/?(start|help)$|مساعدة|ابدأ|بدء/i.test(text) || !text ? HELP : 'أرسل لي رابط فيديو (يبدأ بـ https://) وسأحمّله لك.\nللصوت فقط اكتب «صوت» قبل الرابط.');
    if (!limit('dl:' + u.id, PER_USER, 600e3)) return say(u, 'طلبات كثيرة، حاول بعد قليل ⏳');
    if (active.has(u.id)) return say(u, 'لديك تحميل قيد التنفيذ، انتظر حتى ينتهي.');
    let url; try { url = await checkUrl(mUrl[0]); } catch (e) { return say(u, '⚠️ ' + e.message); }
    const audio = /(^|\s)(صوت|mp3|audio)(\s|$)/i.test(text.replace(mUrl[0], ' '));
    active.add(u.id);
    say(u, queue.length || running >= PAR ? '⏳ طلبك في الانتظار…' : '⏳ جارٍ التحميل…');
    const typing = setInterval(() => liveSend(u.id, 't', BOT_ID), 4000); liveSend(u.id, 't', BOT_ID);
    const jobId = crypto.randomBytes(6).toString('hex');
    try {
      const r = await enqueue(() => download(url, audio, jobId));
      const st = fs.statSync(r.media); if (st.size > MAX_MB * 1048576) { try { fs.unlinkSync(r.media); } catch (e) { } throw Object.assign(new Error('big'), { code: 'EXIT', err: 'larger than max-filesize' }); }
      const ext = path.extname(r.media).slice(1).toLowerCase();
      const final = crypto.randomBytes(18).toString('hex') + '.' + ext, name = String((r.info && r.info.title) || 'clip').replace(/[\\/\u0000-\u001f"<>|?*:]/g, '_').slice(0, 80);
      fs.renameSync(r.media, path.join(DIR, final));
      const th = await smallThumb(r.thumb);
      const link = mediaUrl(final + '/' + encodeURIComponent(name + '.' + ext), origin);
      const meta = [fmtSize(st.size), fmtDur(r.info && r.info.duration)].filter(Boolean).join(' · ');
      const extra = { vid: { u: '/v/' + final + '/' + encodeURIComponent(name + '.' + ext), n: name, s: st.size, d: Math.round((r.info && r.info.duration) || 0), k: audio ? 'audio' : 'video' } };
      if (th) extra.img = putImg(th);
      say(u, (audio ? '🎵 ' : '🎬 ') + name + '\n' + meta + '\n\n' + link + '\n\nالرابط صالح لمدة ' + Math.round(TTL / 3600e3) + ' ساعات.', extra);
    } catch (e) {
      console.error('botdl:', String(e.message || e).slice(0, 200));
      say(u, '❌ ' + reason(e));
    } finally {
      clearInterval(typing); active.delete(u.id);
      try { for (const n of fs.readdirSync(JOBS)) if (n.startsWith(jobId)) fs.unlinkSync(path.join(JOBS, n)); } catch (e) { }
    }
  }
  function onMessage(from, to, msg, req) { if (isBot(to) && from.id !== BOT_ID) { const o = req ? originOf(req) : ''; setImmediate(() => handle(from, msg, o).catch(e => console.error('bot:', e))); } }

  /* ---------- تقديم الملفات مع دعم Range (للمشاهدة والتقديم) ---------- */
  function serve(req, res, url) {
    const m = /^\/v\/([0-9a-f]{36}\.(mp4|mkv|webm|mp3|m4a|mov))(?:\/(.*))?$/.exec(url.pathname);
    if (!m) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    const f = path.join(DIR, m[1]); let st; try { st = fs.statSync(f); } catch (e) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('انتهت صلاحية هذا الملف'); }
    let nm = m[1]; try { if (m[3]) nm = decodeURIComponent(m[3]); } catch (e) { }
    const h = { 'content-type': MT[m[2]], 'accept-ranges': 'bytes', 'content-disposition': "inline; filename*=UTF-8''" + encodeURIComponent(nm), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "sandbox; default-src 'none'" };
    let a = 0, b = st.size - 1, code = 200; const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (r && (r[1] || r[2])) {
      if (r[1]) { a = +r[1]; if (r[2]) b = Math.min(+r[2], b); } else { a = Math.max(0, st.size - +r[2]); }
      if (a > b || a >= st.size) { res.writeHead(416, { 'content-range': 'bytes */' + st.size }); return res.end(); }
      code = 206; h['content-range'] = 'bytes ' + a + '-' + b + '/' + st.size;
    }
    h['content-length'] = b - a + 1; res.writeHead(code, h);
    if (req.method === 'HEAD') return res.end();
    const s = fs.createReadStream(f, { start: a, end: b }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
  }

  return { user, isBot, welcome, onMessage, serve, enabled: ENABLED, id: BOT_ID, username: BOT_USERNAME, _test: { checkUrl, privIp } };
};
