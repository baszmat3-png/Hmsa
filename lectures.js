'use strict';
/* بوت «المحاضرات»: قوائم أزرار متداخلة تحتوي رسائل وصوراً وملفات (PDF وغيرها) مع «محرر الأزرار» للمشرفين.
 * الأزرار تُرسل مع كل رسالة في الحقل kb (صفوف من النصوص) لعرضها كلوحة أزرار في العميل،
 * وإن لم يدعمها العميل فالقائمة تظهر مرقّمة ويكتب المستخدم الرقم أو اسم الزر.
 * متغيرات البيئة:
 *   LEC_ADMINS=user1,user2   أسماء مستخدمي المشرفين (أو معرّفاتهم) — بدونها لا يوجد محرر
 *   LEC_BOT=0                تعطيل البوت
 *   LEC_MAX_MB=30            أقصى حجم لملف يضيفه المشرف
 *   PUBLIC_URL               عنوان الموقع لبناء روابط الملفات
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function (ctx, kit) {
  const { db, save, rid, putImg, getImg, DATA_DIR } = ctx;
  const ENABLED = process.env.LEC_BOT !== '0';
  const PUBLIC = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  const MAX = (+process.env.LEC_MAX_MB || 30) * 1048576;
  const ADMINS = String(process.env.LEC_ADMINS || '').toLowerCase().split(',').map(s => s.trim().replace(/^@/, '')).filter(Boolean);
  const DEF = { id: 'hamsa-bot-lectures', username: 'lectures_bot', name: 'المحاضرات', bio: 'قوائم محاضرات وملفات 📚' };
  const DIR = path.join(DATA_DIR, 'lecfiles');
  try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { }
  const EXT = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip', mp3: 'audio/mpeg', mp4: 'video/mp4' };
  const RES = ['رجوع', 'القائمة الرئيسية', 'محرر الأزرار', 'إضافة زر', 'حذف زر', 'إعادة تسمية', 'ترتيب', 'إضافة رسالة', 'إضافة ملف', 'حذف محتوى', 'إيقاف المحرر', 'إلغاء', 'تم', 'نعم'];

  const say = (u, x, extra) => kit.say(DEF.id, u, x, extra);
  const isAdmin = u => ADMINS.includes(String(u.username || '').toLowerCase()) || ADMINS.includes(u.id);
  const N = s => String(s || '').replace(/^[^\p{L}\p{N}\/]+/u, '').replace(/\s+/g, ' ').trim();
  const num = s => { const t = String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim(); return /^\d{1,3}$/.test(t) ? +t : 0; };
  const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' ميغابايت' : Math.max(1, Math.round(b / 1024)) + ' كيلوبايت';

  /* ---------- الشجرة ---------- */
  function tree() {
    if (!db.lec || !db.lec.root) {
      const mk = t => ({ id: rid(), t, ch: [], it: [] });
      db.lec = { root: { id: 'root', t: 'القائمة الرئيسية', ch: ['المحاضرات', 'ملخصات مهمة', 'نماذج أسئلة', 'تواصل معنا'].map(mk), it: [] } }; save();
    }
    return db.lec.root;
  }
  function resolve(st) { let n = tree(); const ok = []; for (const id of st.p) { const c = n.ch.find(x => x.id === id); if (!c) break; ok.push(id); n = c; } st.p = ok; return n; }
  const filesOf = n => [].concat(n.it.filter(i => i.k === 'file').map(i => i.f), ...n.ch.map(filesOf));

  const ST = new Map();
  const S = u => { let s = ST.get(u.id); if (!s) ST.set(u.id, s = { p: [], ed: false, aw: null }); return s; };

  /* ---------- العرض ---------- */
  function kbFor(n, st, adm) {
    const rows = []; for (let i = 0; i < n.ch.length; i += 2) rows.push(n.ch.slice(i, i + 2).map(c => c.t));
    if (st.p.length) rows.push(['🔙 رجوع', '🔝 القائمة الرئيسية']);
    if (adm) {
      if (!st.ed) rows.push(['🛠 محرر الأزرار']);
      else rows.push(['➕ إضافة زر', '🗑 حذف زر'], ['✏️ إعادة تسمية', '↕️ ترتيب'], ['📝 إضافة رسالة', '📎 إضافة ملف'], ['🧹 حذف محتوى'], ['🛑 إيقاف المحرر']);
    }
    return rows;
  }
  function menu(u, st) {
    const n = resolve(st), adm = isAdmin(u);
    let x = '📂 ' + n.t;
    if (n.ch.length) { x += '\n\n' + n.ch.map((c, i) => (i + 1) + '. ' + c.t).join('\n'); if (x.length > 1850) x = x.slice(0, 1850) + '…'; x += '\n\nاضغط الزر أو اكتب رقمه.'; }
    else if (!n.it.length) x += '\n\nهذا القسم فارغ حالياً.' + (adm && !st.ed ? '\nاستخدم «محرر الأزرار» لإضافة محتوى.' : '');
    if (st.ed) x += '\n\n🛠 وضع المحرر مفعّل.';
    return say(u, x, { kb: kbFor(n, st, adm) });
  }
  const fileUrl = it => '/l/' + it.f + '/' + encodeURIComponent(it.n.replace(/[\\/?#%]/g, '_') + '.' + it.e);
  function sendItem(u, it, origin) {
    if (it.k === 'text') return say(u, it.x);
    if (it.k === 'img') return say(u, it.x || '', { img: it.img });
    if (it.k === 'file') return say(u, '📄 ' + it.n + '\n' + fmtSize(it.s) + '\n\n' + (PUBLIC || origin || '') + fileUrl(it), { file: { u: fileUrl(it), n: it.n, s: it.s, e: it.e, k: 'file' } });
  }
  function enter(u, st, node, origin) { st.p.push(node.id); for (const it of node.it) sendItem(u, it, origin); return menu(u, st); }
  const prompt = (u, x, rows) => say(u, x, { kb: rows || [['إلغاء']] });

  /* ---------- إضافة ملف من رابط ---------- */
  async function addFileFrom(text, node) {
    const m = /https?:\/\/[^\s<>"']+/i.exec(text); if (!m) throw new Error('أرسل رابطاً مباشراً للملف (يبدأ بـ https://)');
    const { buf, type, url } = await kit.fetchBuf(m[0], MAX);
    let ext = ((new URL(url).pathname.split('.').pop() || '').toLowerCase());
    if (!EXT[ext]) ext = /pdf/i.test(type) ? 'pdf' : '';
    if (!EXT[ext]) throw new Error('نوع الملف غير مدعوم (المسموح: ' + Object.keys(EXT).join('، ') + ')');
    if (ext === 'pdf' && buf.slice(0, 5).toString('latin1') !== '%PDF-') throw new Error('الرابط لا يشير إلى ملف PDF حقيقي');
    const f = crypto.randomBytes(18).toString('hex') + '.' + ext;
    fs.writeFileSync(path.join(DIR, f), buf); if (ctx.qPut) ctx.qPut(f, buf);
    let n = text.replace(m[0], '').trim(); if (!n) { try { n = decodeURIComponent(new URL(url).pathname.split('/').pop() || '').replace(/\.[a-z0-9]{2,4}$/i, ''); } catch (e) { } }
    n = (n || 'ملف').slice(0, 60);
    const it = { k: 'file', f, n, e: ext, s: buf.length }; node.it.push(it); return it;
  }

  /* ---------- انتظار إدخال من المشرف ---------- */
  async function awaiting(u, st, msg, t, c, origin) {
    const n = resolve(st), aw = st.aw;
    const stop = () => { st.aw = null; return menu(u, st); };
    if (c === 'إلغاء') { say(u, 'تم الإلغاء.'); return stop(); }
    switch (aw.a) {
      case 'addBtn': {
        const name = t.replace(/\s+/g, ' ').slice(0, 40);
        if (name.length < 1 || RES.includes(N(name))) { return say(u, '⚠️ اسم غير صالح، جرّب اسماً آخر.'); }
        if (n.ch.some(x => N(x.t) === N(name))) return say(u, '⚠️ يوجد زر بهذا الاسم، جرّب اسماً آخر.');
        if (n.ch.length >= 60) { say(u, '⚠️ بلغت الحد الأقصى للأزرار (60).'); return stop(); }
        n.ch.push({ id: rid(), t: name, ch: [], it: [] }); save(); say(u, '✅ تمت إضافة الزر «' + name + '».'); return stop();
      }
      case 'delBtn': { const i = num(c); if (!i || i > n.ch.length) return say(u, '⚠️ أرسل رقم زر صحيح.'); st.aw = { a: 'delBtn2', i: i - 1 }; return prompt(u, 'اكتب «نعم» لتأكيد حذف «' + n.ch[i - 1].t + '» وكل ما بداخله.', [['نعم', 'إلغاء']]); }
      case 'delBtn2': {
        if (c !== 'نعم') { say(u, 'تم الإلغاء.'); return stop(); }
        const x = n.ch[aw.i]; if (x) { for (const f of filesOf(x)) { fs.unlink(path.join(DIR, f), () => { }); if (ctx.qDel) ctx.qDel(f); } n.ch.splice(aw.i, 1); save(); say(u, '🗑 تم حذف «' + x.t + '».'); }
        return stop();
      }
      case 'renPick': { const i = num(c); if (!i || i > n.ch.length) return say(u, '⚠️ أرسل رقم زر صحيح.'); st.aw = { a: 'renName', i: i - 1 }; return prompt(u, 'أرسل الاسم الجديد للزر «' + n.ch[i - 1].t + '».'); }
      case 'renName': {
        const name = t.replace(/\s+/g, ' ').slice(0, 40); if (!name || RES.includes(N(name))) return say(u, '⚠️ اسم غير صالح.');
        const x = n.ch[aw.i]; if (x) { x.t = name; save(); say(u, '✅ تم تغيير الاسم.'); } return stop();
      }
      case 'move': {
        const m = /^(\d{1,3})\s*(فوق|أعلى|اعلى|تحت|أسفل|اسفل|up|down)$/i.exec(c.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
        if (!m || +m[1] < 1 || +m[1] > n.ch.length) return say(u, '⚠️ الصيغة: رقم الزر ثم فوق أو تحت. مثال: 3 فوق');
        const i = +m[1] - 1, j = /فوق|أعلى|اعلى|up/i.test(m[2]) ? i - 1 : i + 1;
        if (j < 0 || j >= n.ch.length) return say(u, '⚠️ لا يمكن النقل أكثر من ذلك.');
        [n.ch[i], n.ch[j]] = [n.ch[j], n.ch[i]]; save(); say(u, '✅ تم النقل.'); return stop();
      }
      case 'addMsg': {
        if (c === 'تم') return stop();
        if (n.it.length >= 60) { say(u, '⚠️ بلغ القسم الحد الأقصى للمحتوى.'); return stop(); }
        if (msg.img) { const d = getImg(msg.img); const ref = d && putImg(d); if (!ref) return say(u, '⚠️ تعذّر حفظ الصورة.'); n.it.push({ k: 'img', img: ref, x: t.slice(0, 1000) }); }
        else if (t) n.it.push({ k: 'text', x: t.slice(0, 2000) }); else return;
        save(); return prompt(u, '✅ أُضيفت. أرسل المزيد أو اكتب «تم».', [['تم', 'إلغاء']]);
      }
      case 'addFile': {
        if (c === 'تم') return stop();
        if (n.it.length >= 60) { say(u, '⚠️ بلغ القسم الحد الأقصى للمحتوى.'); return stop(); }
        say(u, '⏳ جارٍ جلب الملف…');
        try { const it = await addFileFrom(t, n); save(); return prompt(u, '✅ أُضيف الملف «' + it.n + '» (' + fmtSize(it.s) + '). أرسل رابطاً آخر أو اكتب «تم».', [['تم', 'إلغاء']]); }
        catch (e) { return say(u, '⚠️ ' + e.message); }
      }
      case 'delItem': {
        const i = num(c); if (!i || i > n.it.length) return say(u, '⚠️ أرسل رقماً صحيحاً.');
        const it = n.it.splice(i - 1, 1)[0]; if (it.k === 'file') { fs.unlink(path.join(DIR, it.f), () => { }); if (ctx.qDel) ctx.qDel(it.f); }
        save(); say(u, '🗑 تم الحذف.'); return stop();
      }
    }
    st.aw = null;
  }

  /* ---------- المعالجة الرئيسية ---------- */
  async function handle(u, msg, origin) {
    if (!ENABLED) return say(u, 'البوت متوقف مؤقتاً.');
    const st = S(u), adm = isAdmin(u), t = String(msg.x || '').trim(), c = N(t);
    if (st.aw && adm) { await awaiting(u, st, msg, t, c, origin); return; }
    if (!adm) st.ed = false;
    if (/^\/?(start|help)$/i.test(t) || c === 'القائمة الرئيسية' || c === 'القائمه الرئيسيه' || c === 'مساعدة') { st.p = []; st.aw = null; return menu(u, st); }
    if (!t) return menu(u, st);
    if (c === 'رجوع') { st.p.pop(); st.aw = null; return menu(u, st); }
    const n = resolve(st);
    if (adm) {
      if (c === 'محرر الأزرار') { st.ed = true; return menu(u, st); }
      if (st.ed) {
        const list = (title, arr, f) => arr.length ? title + '\n\n' + arr.map((x, i) => (i + 1) + '. ' + f(x)).join('\n') : null;
        switch (c) {
          case 'إيقاف المحرر': st.ed = false; st.aw = null; return menu(u, st);
          case 'إضافة زر': st.aw = { a: 'addBtn' }; return prompt(u, '➕ أرسل اسم الزر الجديد (حتى 40 حرفاً).');
          case 'حذف زر': { const x = list('🗑 أرسل رقم الزر المراد حذفه:', n.ch, z => z.t); if (!x) return say(u, 'لا توجد أزرار في هذا القسم.'); st.aw = { a: 'delBtn' }; return prompt(u, x); }
          case 'إعادة تسمية': { const x = list('✏️ أرسل رقم الزر المراد تغيير اسمه:', n.ch, z => z.t); if (!x) return say(u, 'لا توجد أزرار في هذا القسم.'); st.aw = { a: 'renPick' }; return prompt(u, x); }
          case 'ترتيب': { const x = list('↕️ أرسل رقم الزر ثم فوق أو تحت (مثال: 3 فوق):', n.ch, z => z.t); if (!x) return say(u, 'لا توجد أزرار في هذا القسم.'); st.aw = { a: 'move' }; return prompt(u, x); }
          case 'إضافة رسالة': st.aw = { a: 'addMsg' }; return prompt(u, '📝 أرسل النص أو الصورة التي تريد إضافتها لهذا القسم. اكتب «تم» عند الانتهاء.', [['تم', 'إلغاء']]);
          case 'إضافة ملف': st.aw = { a: 'addFile' }; return prompt(u, '📎 أرسل رابطاً مباشراً لملف (PDF أو Word أو غيره) وسأحفظه في هذا القسم. يمكنك كتابة اسم الملف قبل الرابط. اكتب «تم» عند الانتهاء.', [['تم', 'إلغاء']]);
          case 'حذف محتوى': { const x = list('🧹 أرسل رقم المحتوى المراد حذفه:', n.it, z => z.k === 'text' ? '📝 ' + z.x.slice(0, 40) : z.k === 'img' ? '🖼 صورة' : '📄 ' + z.n); if (!x) return say(u, 'لا يوجد محتوى في هذا القسم.'); st.aw = { a: 'delItem' }; return prompt(u, x); }
        }
      }
    }
    const i = num(c), child = i ? n.ch[i - 1] : n.ch.find(x => N(x.t) === c);
    if (child) return enter(u, st, child, origin);
    say(u, 'لم أفهم اختيارك، اختر من الأزرار 👇'); return menu(u, st);
  }

  const user = () => kit.mkUser(DEF);
  const welcome = u => { if (ENABLED) { user(); kit.welcomeOnce(DEF, u, 'أهلاً بك في بوت المحاضرات 📚\nتصفّح الأقسام من الأزرار، أو اكتب /start للعودة للقائمة الرئيسية.', { kb: kbFor(tree(), { p: [], ed: false }, false) }); } };
  const onMessage = (from, to, msg, req) => { if (to.id === DEF.id && from.id !== DEF.id) { const o = req ? kit.originOf(req) : ''; setImmediate(() => handle(from, msg, o).catch(e => console.error('lectures:', e))); } };

  /* ---------- تقديم الملفات مع Range ---------- */
  async function serve(req, res, url) {
    const m = /^\/l\/([0-9a-f]{36}\.([a-z0-9]{2,4}))(?:\/(.*))?$/.exec(url.pathname);
    const nf = msg => { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end(msg || 'Not found'); };
    if (!m || !EXT[m[2]]) return nf();
    const f = path.join(DIR, m[1]); let st;
    try { st = fs.statSync(f); } catch (e) {
      const b = ctx.pgBlob ? await ctx.pgBlob(m[1]) : null; if (!b) return nf('الملف غير موجود');
      try { fs.writeFileSync(f, b); st = fs.statSync(f); } catch (e2) { return nf(); }
    }
    let nm = m[1]; try { if (m[3]) nm = decodeURIComponent(m[3]); } catch (e) { }
    const h = { 'content-type': EXT[m[2]], 'accept-ranges': 'bytes', 'content-disposition': "inline; filename*=UTF-8''" + encodeURIComponent(nm), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' };
    let a = 0, b = st.size - 1, code = 200; const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (r && (r[1] || r[2])) {
      if (r[1]) { a = +r[1]; if (r[2]) b = Math.min(+r[2], b); } else a = Math.max(0, st.size - +r[2]);
      if (a > b || a >= st.size) { res.writeHead(416, { 'content-range': 'bytes */' + st.size }); return res.end(); }
      code = 206; h['content-range'] = 'bytes ' + a + '-' + b + '/' + st.size;
    }
    h['content-length'] = b - a + 1; res.writeHead(code, h); if (req.method === 'HEAD') return res.end();
    const s = fs.createReadStream(f, { start: a, end: b }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
  }
  return { id: DEF.id, enabled: ENABLED, user, welcome, onMessage, serve };
};
