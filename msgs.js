/* همسة: مراسلة حقيقية بين المستخدمين (نص + صور). المعرّف 'u_<userId>' */
const RM = { seq: 0, uid: null, busy: 0, init: false };
const rmLL = x => { const k = /^📍.*?(-?\d+\.\d+), (-?\d+\.\d+)$/.exec(x || ''); return k ? [+k[1], +k[2]] : null; };
const rmReal = id => typeof id == 'string' && id.startsWith('u_');
const rmHM = at => new Date(at).toTimeString().slice(0, 5);
function rmChat(cid, peer, p) {
  let c = C.find(x => x.id == cid);
  if (!c) { c = { id: cid, n: '', c: '#6c4df6', t: '', m: '', k: 'p', s: '', real: 1 }; C.unshift(c); }
  if (p) { const nm = p.name || p.username || 'مستخدم'; c.l = [...nm][0]; c.rn = nm; c.n = esc(nm) + (p.vf ? VB : ''); c.s = p.username ? '@' + p.username : c.s; }
  if (!M[cid]) M[cid] = [];
  return c;
}
function rmPurge() { for (let i = C.length - 1; i >= 0; i--) if (C[i].real) { delete M[C[i].id]; C.splice(i, 1); } }
function rmLast(c, m) { c.m = m.x || (m.im ? '📷 صورة' : ''); c.t = m.t; }
function rmDraw(id, m) {
  if (R != 'chat/' + id) return; const sc = $('#msgs'); if (!sc) return; const box = sc.querySelector('.chatbg') || sc;
  const d = document.createElement('div'); d.innerHTML = rmV0(id); const s0 = d.querySelector('#msgs'), src = s0 && (s0.querySelector('.chatbg') || s0); if (!src) return;
  [...src.children].slice(box.children.length).forEach(n => box.appendChild(n)); sc.scrollTop = sc.scrollHeight;
}
function rmRead(c) { if (c.ls) { S.rmr = S.rmr || {}; if (S.rmr[c.id] != c.ls) { S.rmr[c.id] = c.ls; save(); } } c.u = 0; }
async function rmPoll() {
  const me = S.me && S.me.id; if (!S.tk || !me || document.hidden) return; if (RM.busy) { RM.again = 1; return; } RM.busy = 1;
  try {
    if (RM.uid != me) { rmPurge(); RM.seq = 0; RM.uid = me; RM.init = !S.rmr; if (!S.rmr) S.rmr = {}; }
    let changed = false, more = true;
    while (more) {
      const j = await api('/msgs?since=' + RM.seq); more = j.more;
      for (const g of j.msgs) {
        RM.seq = g.seq; const out = g.from == me, peer = out ? g.to : g.from, cid = 'u_' + peer, c = rmChat(cid, peer, j.peers[peer]), ms = M[cid];
        if (ms.some(x => x.sid == g.id)) continue;
        c.ls = g.seq;
        const pend = out && ms.find(x => x.pend && !x.sid && (x.x || '') == (g.x || '') && !!x.im == !!g.img);
        if (pend) { pend.sid = g.id; delete pend.pend; continue; }
        const m = { [out ? 'out' : 'in']: 1, x: g.x, im: g.img, t: rmHM(g.at), sid: g.id, ck: out ? 1 : 0 }; const ll = rmLL(g.x); if (ll) m.ll = ll;
        ms.push(m); rmLast(c, m); changed = true;
        if (R == 'chat/' + cid && !document.hidden) { rmDraw(cid, m); rmRead(c); }
        else if (!out) {
          if (RM.init || g.seq <= (S.rmr[cid] || 0)) { /* قديمة */ } else { c.u = (c.u || 0) + 1; if (!RM.init) toast((c.rn || '') + ': ' + (g.x || '📷 صورة').slice(0, 40)); }
        }
        if (RM.init) S.rmr[cid] = g.seq;
        const i = C.indexOf(c); if (i > 0) { C.splice(i, 1); C.unshift(c); }
      }
    }
    if (RM.init) { RM.init = false; save(); }
    if (changed && R == 'chats') route();
  } catch (e) { /* يُعاد المحاولة */ }
  RM.busy = 0; if (RM.again) { RM.again = 0; rmPoll(); }
}
async function rmPost(id, o) {
  const c = rmChat(id), m = { out: 1, x: o.x || '', im: o.img, t: now(), ck: 1, pend: 1 }; const ll = rmLL(o.x); if (ll) m.ll = ll;
  M[id].push(m); rmLast(c, m); rmDraw(id, m);
  try { const j = await api('/msgs', { b: { to: id.slice(2), x: o.x || '', img: o.img } }); m.sid = j.msg.id; delete m.pend; c.ls = Math.max(c.ls || 0, j.msg.seq); rmRead(c); }
  catch (e) { M[id].splice(M[id].indexOf(m), 1); toast(e.m || e.message || 'تعذّر الإرسال'); if (R == 'chat/' + id) { const k = $('#inp'), v = k && k.value; route(); const n = $('#inp'); if (n && v) n.value = v; } }
}
const rmSend0 = send;
send = function (id) {
  if (!rmReal(id)) return rmSend0(id);
  const i = $('#inp'), v = i.value.trim(); if (!v) return rec(id);
  RP = null; i.value = ''; rmPost(id, { x: v }); i.focus();
};
const rmPush0 = push;
push = function (id, m) {
  if (!rmReal(id) || !m.out) return rmPush0(id, m);
  if (m.x && !m.fl && !m.vd && !m.im) return rmPost(id, { x: m.x });
  toast('هذا النوع غير متاح بعد في المحادثات الحقيقية');
};
const rmAddF0 = addF;
addF = function (id, f) {
  if (!rmReal(id)) return rmAddF0(id, f);
  if (!f.type.startsWith('image/')) return toast('الفيديو والملفات غير متاحة بعد في المحادثات الحقيقية');
  const u = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    for (const [mx, q] of [[1080, .8], [800, .7], [600, .6]]) {
      const k = Math.min(1, mx / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); const d = cv.toDataURL('image/jpeg', q);
      if (d.length <= 240000) { URL.revokeObjectURL(u); return rmPost(id, { img: d }); }
    }
    toast('الصورة كبيرة جداً');
  };
  im.onerror = () => toast('تعذّر قراءة الصورة'); im.src = u;
};
const rmV0 = V.chat;
V.chat = function (id) { const c = C.find(x => x.id == id); if (c && c.real) rmRead(c); return rmV0(id); };
function rmOpen(uid) {
  const m = CX.m.find(x => x.id == uid); if (!m) return; closeSh();
  rmChat('u_' + uid, uid, { name: ctName(m.h) || m.name, username: m.username, vf: m.vf }); location.hash = '#/chat/u_' + uid;
}
ctOpen = function (id) {
  const m = CX.m.find(x => x.id == id); if (!m) return; const nm = ctName(m.h) || m.name;
  sheet(`<div style="padding:8px 20px 18px;text-align:center">${ctAv(m, nm).replace(/52/g, '84')}<h3 style="margin:10px 0 2px">${esc(nm)}${m.vf ? VB : ''}</h3><p class="note" style="margin-bottom:14px">@${esc(m.username)}</p><button type="button" class="btn" onclick="rmOpen('${m.id}')">إرسال رسالة</button></div>`);
};
/* ---- لحظي: بث SSE عبر fetch (يحمل رأس التفويض)، مع استطلاع احتياطي بطيء ---- */
const RS = { ctl: null, up: 0, bo: 1000, tick: 0, ty: 0 };
function rsEvent(b) {
  let ev = 'message', data = ''; for (const l of b.split('\n')) { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data = l.slice(5).trim(); }
  if (ev == 'm') rmPoll(); else if (ev == 't') rsTyping(data); else if (ev == 'ready') { RS.up = 1; RS.bo = 1000; rmPoll(); }
}
async function rsConnect() {
  if (!S.tk || RS.ctl) return; const ctl = new AbortController(); RS.ctl = ctl;
  try {
    const r = await fetch('/api/stream', { headers: { authorization: 'Bearer ' + S.tk }, signal: ctl.signal }); if (!r.ok || !r.body) throw 0;
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (; ;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); rsEvent(blk); } }
  } catch (e) { }
  RS.up = 0; RS.ctl = null; if (S.tk) setTimeout(rsConnect, RS.bo = Math.min(RS.bo * 2, 15000));
}
function rsTyping(uid) {
  if (R != 'chat/u_' + uid) return; const sm = document.querySelector('.hd .t small'); if (!sm) return;
  if (!RS.ty) RS.old = sm.textContent; sm.textContent = S.lang == 'en' ? 'typing…' : 'يكتب…'; sm.style.color = 'var(--p)'; clearTimeout(RS.ty);
  RS.ty = setTimeout(() => { RS.ty = 0; const s2 = document.querySelector('.hd .t small'); if (s2) { s2.textContent = RS.old; s2.style.color = ''; } }, 3500);
}
let rsLast = 0;
document.addEventListener('input', e => {
  if (!e.target || e.target.id != 'inp' || !/^chat\/u_/.test(R) || Date.now() - rsLast < 2500) return; rsLast = Date.now();
  api('/typing', { b: { to: R.slice(7) } }).catch(() => { });
});
setInterval(() => { if (S.tk && !RS.ctl) rsConnect(); if (!S.tk && RS.ctl) { RS.ctl.abort(); } if (!RS.up || ++RS.tick % 10 == 0) rmPoll(); }, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { rmPoll(); if (!RS.ctl) rsConnect(); } });
setTimeout(rmPoll, 800); setTimeout(rsConnect, 300);
