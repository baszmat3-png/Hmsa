/* همسة: تفاعل الرسائل (فتح بنقرة، قائمة بضغطة مطوّلة، حفظ)، الفيديو، وإنشاء القنوات وإعداداتها — يُحمَّل بعد contacts.js */
const xId = () => R.split('/')[1];
const xMsg = (id, i) => (M[id] || [])[i];
/* ---- العارض: صورة / فيديو ---- */
function xView(url, kind, name) {
  closeMn(); const o = document.createElement('div'); o.id = 'vw'; o.className = 'vw';
  o.innerHTML = `<div class="vbar"><button type="button" class="ib" aria-label="إغلاق" onclick="xViewClose()">${I('x', 24)}</button><button type="button" class="ib" aria-label="حفظ" onclick="xDl('${url}','${esc(name || '')}')">${I('dl', 24)}</button></div>${kind == 'v' ? `<video src="${url}" controls autoplay playsinline></video>` : `<img src="${url}" alt="">`}`;
  if (kind != 'v') { let lt = 0; o.onclick = e => { if (e.target.closest('.vbar')) return; const n = Date.now(); if (n - lt < 350) xViewClose(); lt = n; }; }
  $('#app').appendChild(o);
}
function xViewClose() { const o = $('#vw'); if (o) { const v = o.querySelector('video'); v && v.pause(); o.remove(); } }
function xDl(url, name) { const a = document.createElement('a'); a.href = url; a.download = name || 'hamsa-' + Date.now(); document.body.appendChild(a); a.click(); a.remove(); toast('تم الحفظ في التنزيلات'); }
function xSave(id, i) { const m = xMsg(id, i); if (!m) return; const u = m.im || m.vd || m.fu; if (u) xDl(u, m.nm || m.fl); }
/* ---- نقرة واحدة: فتح الملف / الصورة / الموقع ---- */
function xOpenMsg(id, i) {
  const m = xMsg(id, i); if (!m) return;
  if (m.im) return xView(m.im, 'i', m.nm);
  if (m.vd) return xView(m.vd, 'v', m.nm);
  if (m.ll) { const q = m.ll[0] + ',' + m.ll[1]; return /Android/i.test(navigator.userAgent) ? (location.href = 'geo:' + q + '?q=' + q) : window.open('https://www.google.com/maps?q=' + q, '_blank'); }
  if (m.fl) { if (!m.fu) return toast('هذا ملف تجريبي، أرسل ملفاً حقيقياً من المرفقات لفتحه'); return xOpenWith(m); }
}
/* فتح الملف: قائمة خيارات (فتح / فتح عبر تطبيق / حفظ). كل زر يعمل داخل نفس الضغطة ليسمح به المتصفح */
let XF = null;
/* الضغط على الملف يفتحه مباشرة بلا قائمة */
function xOpenWith(m) { XF = m; xFileOpen(true); }
const xAndroid = () => /Android/i.test(navigator.userAgent);
async function xUpload(m) {
  if (m.su) return m;
  const blob = m.ff || await (await fetch(m.fu)).blob();
  const r = await fetch('/upload?name=' + encodeURIComponent(m.fl), { method: 'POST', headers: { authorization: 'Bearer ' + S.tk, 'content-type': 'application/octet-stream' }, body: blob });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw { m: j.error || 'تعذّر تجهيز الملف' };
  m.su = location.origin + j.url; m.sty = (j.type || 'application/octet-stream').split(';')[0]; return m;
}
/* intent:// يفتح قائمة تطبيقات الهاتف المناسبة للملف (قارئ PDF، Word، Excel…) أو التطبيق الوحيد مباشرة */
const xIntent = m => { const u = new URL(m.su); return 'intent://' + u.host + u.pathname + '#Intent;scheme=' + u.protocol.slice(0, -1) + ';action=android.intent.action.VIEW;type=' + m.sty + ';S.browser_fallback_url=' + encodeURIComponent(m.su) + ';end'; };
async function xFileOpen(direct) {
  const m = XF; if (!m) return; const ext = (m.fl.split('.').pop() || '').toLowerCase(), viewable = /^(application\/pdf|text\/|audio\/|image\/)/.test(m.ft || '') || ext == 'pdf';
  if (!direct) closeSh();
  if (window.HamsaNative && S.tk) {
    const t0 = Date.now(); if (!m.su) toast('جارٍ الفتح…');
    try { await xUpload(m); HamsaNative.openFile(m.su, m.sty, m.fl); return; } catch (e) { return toast((e && e.m) || 'تعذّر الفتح'); }
  }
  if (xAndroid() && S.tk) {
    if (m.su) { location.href = xIntent(m); return; }
    const t0 = Date.now(); toast('جارٍ الفتح…');
    try { await xUpload(m); if (Date.now() - t0 > 4000) return toast('الملف جاهز، اضغط عليه مرة أخرى لفتحه'); location.href = xIntent(m); return; }
    catch (e) { toast((e && e.m) || 'تعذّر الفتح'); }
  }
  if (viewable) { const w = window.open(m.fu, '_blank'); if (w) return; }
  xDl(m.fu, m.fl); toast('تم تنزيل الملف، افتحه من إشعار التنزيل أو تطبيق الملفات');
}
function xFileShare() {
  const m = XF; if (!m) return;
  const go = f => { if (navigator.canShare && navigator.canShare({ files: [f] })) { closeSh(); navigator.share({ files: [f] }).catch(() => { }); } else toast('الفتح عبر تطبيق آخر غير مدعوم في هذا المتصفح، استخدم «حفظ في التنزيلات»'); };
  if (m.ff) return go(m.ff);
  fetch(m.fu).then(r => r.blob()).then(b => go(new File([b], m.fl, { type: m.ft || b.type || 'application/octet-stream' }))).catch(() => toast('تعذّر فتح الملف'));
}
function xFileSave() { const m = XF; if (!m) return; closeSh(); if (window.HamsaNative && S.tk) { xUpload(m).then(() => HamsaNative.saveFile(m.su, m.fl)).catch(e => toast((e && e.m) || 'تعذّر الحفظ')); return; } xDl(m.fu, m.fl); }
/* ---- ضغطة مطوّلة: القائمة ---- */
function xChDeco(id) {
  const c = C.find(x => x.id == id); if (!c || c.k != 'c') return; const g = xChCfg(id);
  document.querySelectorAll('#msgs .m.out[data-i]').forEach(e => {
    if (e.dataset.dc) return; e.dataset.dc = 1;
    if (g.sig) e.querySelector('time').insertAdjacentHTML('beforebegin', `<small class="sg">${esc(((S.fn || '') + ' ' + (S.ln || '')).trim())}</small>`);
    if (g.sig && g.prof) e.insertAdjacentHTML('afterbegin', `<span class="pa">${myav(26)}</span>`);
  });
}
/* تشغيل تلقائي بالصوت؛ إن منع المتصفح الصوت قبل أي لمسة يبدأ صامتاً ثم يُفعَّل الصوت عند أول لمسة. فيديو واحد فقط في كل مرة */
let xMutedFb = 0, xCur = null;
function xPlay(v) {
  xCur = v; document.querySelectorAll('#msgs video').forEach(o => { if (o !== v) o.pause(); });
  v.muted = false;
  v.play().catch(() => {
    if (xCur !== v) return; v.muted = true; v.play().catch(() => {});
    if (!xMutedFb) { xMutedFb = 1; document.addEventListener('pointerup', () => { xMutedFb = 0; document.querySelectorAll('#msgs video').forEach(o => { if (!o.paused) { o.muted = false; o.play().catch(() => {}); } }); }, { once: true }); }
  });
}
bindMsgs = function (m) {
  let t, sx, sy, fired = 0;
  const el = e => { const x = e.target.closest('.m[data-i]'); return x && !e.target.closest('button,a,input,.pb') ? x : null; };
  const long = x => { clearTimeout(t); fired = 1; setTimeout(() => { fired = 0; }, 700); navigator.vibrate && navigator.vibrate(15); msgMenu(xId(), +x.dataset.i, x); };
  m.addEventListener('touchstart', e => { const x = el(e); if (!x) return; fired = 0; sx = e.touches[0].clientX; sy = e.touches[0].clientY; t = setTimeout(() => long(x), 450); }, { passive: true });
  m.addEventListener('touchmove', e => { if (Math.abs(e.touches[0].clientX - sx) > 10 || Math.abs(e.touches[0].clientY - sy) > 10) clearTimeout(t); }, { passive: true });
  m.addEventListener('touchend', () => clearTimeout(t), { passive: true });
  m.oncontextmenu = e => { const x = el(e); if (!x) return; e.preventDefault(); if (!fired) long(x); };
  m.onclick = e => { if (fired) { fired = 0; e.preventDefault(); return; } const x = el(e); if (x) xOpenMsg(xId(), +x.dataset.i); };
  xChDeco(xId());
  if (S.autoplay !== false && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(en => { const v = en.target; if (en.isIntersecting) xPlay(v); else v.pause(); }), { threshold: .6 });
    m.querySelectorAll('video[data-auto]').forEach(v => io.observe(v));
  }
};
const _msgMenu = msgMenu;
msgMenu = function (id, i, el) {
  _msgMenu(id, i, el); const m = xMsg(id, i), card = $('#mn .mcard'); if (!m || !card) return;
  const c = C.find(x => x.id == id), prot = c && c.k == 'c' && xChCfg(id).prot, media = m.im || m.vd || m.fu;
  if (m.im || m.vd || m.fl || m.vo || m.ll) card.querySelectorAll('button').forEach(b => { if (/'(cp|fw)'/.test(b.getAttribute('onclick') || '')) b.remove(); });
  if (prot) card.querySelectorAll('button').forEach(b => { if (/'(cp|fw)'/.test(b.getAttribute('onclick') || '')) b.remove(); });
  if (media && !prot) card.insertAdjacentHTML('afterbegin', `<button type="button" onclick="closeMn();xSave('${id}',${i})">${I('dl', 22)}<span>حفظ</span></button>`);
};
/* ---- القنوات: إنشاء وإعدادات (للمالك والمشرفين فقط) ---- */
const xChCfg = id => { S.chs = S.chs || {}; return S.chs[id] = S.chs[id] || {}; };
(S.mych || []).forEach(c => { if (!C.some(x => x.id == c.id)) C.unshift(c); });
const _vChats = V.chats;
V.chats = function () { return _vChats.apply(this, arguments).replace(/(<button class="fab") onclick="go\('contacts'\)"/, '$1 onclick="xNew()"'); };
function xNew() {
  sheet(`<div class="grp" style="margin:0"><button class="row" onclick="closeSh();go('contacts')"><span class="ic">${I('chat', 20)}</span><span class="x">محادثة جديدة</span></button><button class="row" onclick="closeSh();xChNewSheet()"><span class="ic">${I('horn', 20)}</span><span class="x">قناة جديدة</span></button></div>`);
}
function xChNewSheet() {
  sheet(`<h3 style="margin:8px 0">قناة جديدة</h3><input class="in" id="cn1" maxlength="40" placeholder="اسم القناة" style="width:100%;margin-bottom:10px"><input class="in" id="cn2" maxlength="200" placeholder="الوصف (اختياري)" style="width:100%"><button class="btn" style="margin-top:14px;width:100%" onclick="xChCreate()">إنشاء</button>`);
}
function xChCreate() {
  const n = ($('#cn1').value || '').trim(); if (n.length < 2) return toast('اكتب اسم القناة');
  const c = { id: 'ch' + Date.now().toString(36), n, d: ($('#cn2').value || '').trim(), c: C[3].c, l: n[0], t: now(), m: 'تم إنشاء القناة', k: 'c', s: 'قناة · مشترك واحد', adm: 1, own: 1 };
  C.unshift(c); S.mych = [...(S.mych || []), c]; M[c.id] = []; save(); closeSh(); go('chat/' + c.id);
}
const _vInfo = V.info;
V.info = function (id) {
  let h = _vInfo.apply(this, arguments); const c = C.find(x => x.id == id);
  if (c && c.k == 'c') h = c.adm ? h.replace("onclick=\"toast('تعديل')\"", `onclick="xChEdit('${id}')"`) : h.replace(/<button class="ib" onclick="toast\('تعديل'\)">.*?<\/button>/, '');
  return h;
};
let XCH = '';
function xChEdit(id) { XCH = id; go('s/chset'); }
const xChSw = (k, t, s) => `<div class="row" onclick="xChTg('${k}',this)" role="switch"><span class="x">${t}${s ? `<small>${s}</small>` : ''}</span><span class="sw ${xChCfg(XCH)[k] ? 'on' : ''}"></span></div>`;
function xChTg(k, e) { const g = xChCfg(XCH); g[k] = !g[k]; save(); if (k == 'sig') return route(); e.querySelector('.sw').classList.toggle('on', g[k]); }
function xChSet() {
  const c = C.find(x => x.id == XCH);
  if (!c || !c.adm) return xPage('إعدادات القناة', '<p class="note">هذه الإعدادات للمالك والمشرفين فقط.</p>');
  const g = xChCfg(c.id), pub = g.pub !== false;
  return xPage('إعدادات القناة', `<div class="grp"><input class="in" id="chn" maxlength="40" value="${esc(c.n)}" placeholder="اسم القناة" style="width:calc(100% - 28px);margin:10px 14px 0"><input class="in" id="chd" maxlength="200" value="${esc(c.d || '')}" placeholder="الوصف (اختياري)" style="width:calc(100% - 28px);margin:10px 14px"><button class="btn" style="margin:0 14px 14px" onclick="xChSave()">حفظ</button></div>
<div class="grp"><h3>نوع القناة</h3>${xRd(pub, 'قناة عامة', "xChPub(1)")}${xRd(!pub, 'قناة خاصة', "xChPub(0)")}${pub ? `<div class="frow" style="padding:8px 14px"><input class="in" id="chl" dir="ltr" maxlength="32" value="${esc(g.link || '')}" placeholder="رابط عام: hamsa_channel" style="width:100%"><small class="note" style="display:block;padding:6px 0 0">أحرف إنجليزية وأرقام وشرطة سفلية، 5 أحرف على الأقل.</small></div>` : ''}</div>
<div class="grp">${xChSw('sig', 'توقيع الرسائل', 'يظهر اسم المشرف الناشر أسفل كل رسالة')}${g.sig ? xChSw('prof', 'عرض الملفات التعريفية للناشرين', 'تظهر صورة المشرف بجانب الرسالة') : ''}${xChSw('prot', 'تقييد حفظ المحتوى', 'يمنع المشتركين من نسخ المحتوى وحفظه أو تحويله')}</div>
<div class="grp"><button class="row"><span class="x">المشرفون<small>أنت (المالك)</small></span></button><button class="row"><span class="x">المشتركون<small>1</small></span></button></div>
${c.own ? `<div class="grp"><button class="row dg" onclick="xChDel()"><span class="x">حذف القناة</span></button></div>` : ''}`);
}
function xChPub(v) { xChCfg(XCH).pub = !!v; save(); route(); }
function xChSave() {
  const c = C.find(x => x.id == XCH), n = ($('#chn').value || '').trim(); if (n.length < 2) return toast('اكتب اسم القناة');
  const l = $('#chl'); if (l && l.value.trim()) { if (!/^[a-zA-Z0-9_]{5,32}$/.test(l.value.trim())) return toast('الرابط غير صالح'); xChCfg(c.id).link = l.value.trim(); }
  c.n = n; c.l = n[0]; c.d = ($('#chd').value || '').trim(); const o = (S.mych || []).find(x => x.id == c.id); if (o) Object.assign(o, { n: c.n, l: c.l, d: c.d }); save(); toast('تم الحفظ');
}
function xChDel() {
  dlg(`<h3>حذف القناة؟</h3><p class="note" style="padding:4px 0 8px">سيتم حذف القناة وكل رسائلها نهائياً.</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" style="background:var(--sf);color:var(--tx)" onclick="closeDlg()">إلغاء</button><button class="btn" style="background:var(--red)" onclick="xChDel2()">حذف</button></div>`);
}
function xChDel2() { closeDlg(); const i = C.findIndex(x => x.id == XCH); if (i > -1) C.splice(i, 1); S.mych = (S.mych || []).filter(x => x.id != XCH); delete M[XCH]; if (S.chs) delete S.chs[XCH]; save(); rep('chats'); }
XP.chset = xChSet;
route();
