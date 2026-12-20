'use strict';
/* أدوات مشتركة لبوتات همسة: إنشاء حساب البوت، إرسال الرسائل، الترحيب، فحص الروابط */
const net = require('net');
const dns = require('dns').promises;

module.exports = function (ctx) {
  const { db, save, rid, now, liveSend } = ctx;

  /* حساب البوت: يُنشأ عند الحاجة ويظهر كمستخدم موثّق */
  function mkUser(def) {
    let b = db.users.find(x => x.id === def.id);
    if (!b) {
      b = { id: def.id, phone: 'bot:' + def.username, name: def.name, username: def.username, bio: def.bio || '', photo: '', status: 'active', createdAt: now(), profileDone: true, verified: true, bot: true, cnt: { username: 0, phone: 0 }, devices: [], ips: [], tokens: [], prefs: {} };
      db.users.push(b); save();
    }
    return b;
  }

  /* رسالة من البوت إلى مستخدم. extra يمكن أن يحمل img أو kb (لوحة أزرار) أو file/vid */
  function say(botId, to, x, extra) {
    const m = Object.assign({ seq: ++db.seq, id: rid(), from: botId, to: to.id, x: String(x == null ? '' : x).slice(0, 2000), img: undefined, at: now() }, extra || {});
    db.msgs.push(m); liveSend(to.id, 'm'); save(); return m;
  }
  const typing = (botId, uid) => { liveSend(uid, 't', botId); const t = setInterval(() => liveSend(uid, 't', botId), 4000); return () => clearInterval(t); };

  /* ترحيب لمرة واحدة لكل مستخدم لكل بوت */
  function welcomeOnce(def, u, text, extra) {
    if (u.id === def.id || !u.profileDone) return;
    u.bw = u.bw || {}; if (u.bw[def.id]) return;
    u.bw[def.id] = 1; say(def.id, u, text, extra);
  }

  function originOf(req) {
    try {
      const h = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      const p = String(req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http')).split(',')[0].trim();
      return /^[a-z0-9.\-:\[\]]+$/i.test(h) && /^https?$/.test(p) ? p + '://' + h : '';
    } catch (e) { return ''; }
  }

  /* تقسيم نص طويل إلى رسائل ≤ max حرفاً عند حدود الفقرات */
  function chunk(text, max) {
    max = max || 1800; const out = []; let cur = '';
    for (const para of String(text).split(/\n{2,}/)) {
      if (para.length > max) { if (cur) { out.push(cur); cur = ''; } for (let i = 0; i < para.length; i += max) out.push(para.slice(i, i + max)); continue; }
      if ((cur + '\n\n' + para).length > max && cur) { out.push(cur); cur = para; } else cur = cur ? cur + '\n\n' + para : para;
    }
    if (cur) out.push(cur); return out;
  }

  /* منع الوصول للشبكة الداخلية (SSRF) */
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
    let a; try { a = net.isIP(h) ? [{ address: h }] : await dns.lookup(h, { all: true }); } catch (e) { throw new Error('تعذّر الوصول للموقع'); }
    if (!a.length || a.some(x => privIp(x.address))) throw new Error('هذا الرابط غير مسموح');
    return u.href;
  }

  /* جلب ملف من رابط مع حد للحجم وتتبّع التحويلات يدوياً (كل قفزة تُفحص) */
  async function fetchBuf(url, maxBytes, f) {
    f = f || ctx.fetch || fetch;
    for (let hop = 0; hop < 4; hop++) {
      url = await checkUrl(url);
      const r = await f(url, { redirect: 'manual', signal: AbortSignal.timeout(40e3), headers: { 'user-agent': 'Mozilla/5.0 HamsaBot' } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location'), url).href; continue; }
      if (!r.ok) throw new Error('تعذّر تحميل الملف (' + r.status + ')');
      const len = +r.headers.get('content-length') || 0; if (len > maxBytes) throw new Error('الملف كبير جداً');
      const chunks = []; let n = 0;
      if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (; ;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > maxBytes) { try { rd.cancel(); } catch (e) { } throw new Error('الملف كبير جداً'); } chunks.push(Buffer.from(value)); } }
      else { const b = Buffer.from(await r.arrayBuffer()); if (b.length > maxBytes) throw new Error('الملف كبير جداً'); chunks.push(b); }
      return { buf: Buffer.concat(chunks), type: String(r.headers.get('content-type') || ''), url };
    }
    throw new Error('تحويلات كثيرة');
  }

  return { mkUser, say, typing, welcomeOnce, originOf, chunk, checkUrl, fetchBuf, privIp };
};
