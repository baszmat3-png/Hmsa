/* همسة: الإعدادات الوظيفية (تُحمَّل بعد app.js وتعتمد على دوالّه العامة) */

/* ===== أدوات عامة ===== */
const xSize = b => b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
const xMin = t => { const [h, m] = String(t).split(':'); return (+h || 0) * 60 + (+m || 0); };
const xHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const xMix = (a, b, t) => { const p = xHex(a), q = xHex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const xPage = (title, body) => `<div class="hd">${bk()}<h1 style="font-size:22px">${title}</h1></div><div class="body" id="set">${body}</div>`;
const xSw = (k, t, s) => `<div class="row" onclick="xTg('${k}',this)" role="switch"><span class="x">${t}${s ? `<small>${s}</small>` : ''}</span><span class="sw ${S[k] ? 'on' : ''}"></span></div>`;
const xRd = (on, t, f) => `<div class="row" onclick="${f}" role="radio"><span class="rdo ${on ? 'on' : ''}"></span><span class="x">${t}</span></div>`;

/* ===== المظهر: لون النمط، الزوايا، الوضع الليلي الآلي، القائمة، الحركة ===== */
function xEff() {
  if (window.TP && TP[S.tp]) return TP[S.tp].base;
  if (S.nightAuto) {
    const n = new Date(), m = n.getHours() * 60 + n.getMinutes(), f = xMin(S.nf || '20:00'), t = xMin(S.nt || '06:00');
    return (f > t ? (m >= f || m < t) : (m >= f && m < t)) ? 'dark' : 'light';
  }
  return S.theme == 'auto' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : S.theme;
}
function xApply(d) {
  d = d || document.documentElement.dataset.theme;
  const r = document.documentElement.style, a = S.acc;
  if (a) {
    if (d == 'dark') { r.setProperty('--p', xMix(a, '#ffffff', .35)); r.setProperty('--out', xMix(a, '#000000', .15)); r.setProperty('--pt', xMix(a, '#0e0f18', .78)); }
    else { r.setProperty('--p', a); r.setProperty('--out', a); r.setProperty('--pt', xMix(a, '#ffffff', .9)); }
  } else ['--p', '--out', '--pt'].forEach(k => r.removeProperty(k));
  if (typeof tpApply == 'function') tpApply();
  r.setProperty('--rad', (S.rad == null ? 20 : S.rad) + 'px');
  document.documentElement.classList.toggle('noanim', !!S.noAnim);
  document.documentElement.dataset.list = S.lst || 2;
}
setInterval(() => { if (S.nightAuto) theme(); }, 60000);

function xTg(k, el) { S[k] = !S[k]; el.querySelector('.sw').classList.toggle('on', !!S[k]); save(); theme(); }
function xAcc(c) { S.acc = c == '#6c4df6' ? '' : c; save(); theme(); document.querySelectorAll('.swt button').forEach(b => b.classList.toggle('on', (S.acc || '#6c4df6') == b.dataset.c)); }
function xThemeSet(k) { S.theme = k; save(); theme(); document.querySelectorAll('#thm button').forEach(b => b.classList.toggle('on', b.dataset.k == k)); }
function xLst(n) { S.lst = n; save(); xApply(); document.querySelectorAll('.opt2 button').forEach(b => b.classList.toggle('on', +b.dataset.n == n)); }
function xSwp(a) { S.swp = a; save(); const e = $('#swg'); if (e) e.innerHTML = xSwpHTML(); }

const XSW = [['none', 'بدون'], ['pin', 'تثبيت'], ['mute', 'كتم'], ['read', 'تحديد كمقروء'], ['folder', 'تغيير المجلد'], ['del', 'حذف المحادثة']];
const xSwpHTML = () => XSW.map(a => xRd((S.swp || 'none') == a[0], a[1], `xSwp('${a[0]}')`)).join('');

function xLook() {
  const accs = ['#6c4df6', '#2f9bf0', '#22b455', '#f59e0b', '#ef4b5f', '#12b5b0', '#ec4899', '#64748b'];
  const lines = n => Array.from({ length: n }, () => '<i></i>').join('');
  return xPage('إعدادات المحادثات', `
<div class="grp"><h3>حجم خط الرسائل</h3><div class="slid"><input type="range" min="13" max="24" value="${S.fs}" oninput="S.fs=+this.value;$('#fv').textContent=S.fs;theme();save()"><b id="fv">${S.fs}</b></div>
<div class="chatbg" style="min-height:0;margin-top:8px"><div class="m in">صباح الخير! ما الوقت الآن؟<time>2:06 م</time></div><div class="m out">الوقت صباح هنا في دبي 😎<time>2:21 م</time></div></div></div>
<div class="grp"><h3>زوايا الرسالة</h3><div class="slid"><input type="range" min="0" max="22" value="${S.rad == null ? 20 : S.rad}" oninput="S.rad=+this.value;$('#rv').textContent=S.rad;xApply();save()"><b id="rv">${S.rad == null ? 20 : S.rad}</b></div></div>
<div class="grp"><h3>لون النمط</h3><div class="swt">${accs.map(c => `<button type="button" data-c="${c}" style="background:${c}" class="${(S.acc || '#6c4df6') == c ? 'on' : ''}" onclick="xAcc('${c}')" aria-label="لون"></button>`).join('')}</div></div>
<div class="grp"><h3>ثيمات جاهزة</h3><div id="tpl">${typeof tpHTML == 'function' ? tpHTML() : ''}</div><p class="note">اضغط على الثيم لتفعيله، واضغط عليه مرة أخرى للإلغاء.</p></div>
<div class="grp"><h3>السمة</h3><div class="seg" id="thm">${[['auto', 'تلقائي'], ['light', 'نهاري'], ['dark', 'ليلي']].map(t => `<button data-k="${t[0]}" class="${S.theme == t[0] ? 'on' : ''}" onclick="xThemeSet('${t[0]}')">${t[1]}</button>`).join('')}</div>
${xSw('nightAuto', 'الوضع الليلي الآلي', 'يتحول إلى الوضع الليلي في الأوقات المحددة ويعود نهارياً بعدها')}
<div class="row"><span class="x">من</span><input type="time" class="tm" value="${S.nf || '20:00'}" onchange="S.nf=this.value;save();theme()"><span class="x" style="text-align:end">إلى</span><input type="time" class="tm" value="${S.nt || '06:00'}" onchange="S.nt=this.value;save();theme()"></div></div>
<div class="grp"><h3>عرض قائمة المحادثات</h3><div class="opt2"><button type="button" data-n="2" class="${(S.lst || 2) == 2 ? 'on' : ''}" onclick="xLst(2)">${lines(2)}سطران اثنان</button><button type="button" data-n="3" class="${S.lst == 3 ? 'on' : ''}" onclick="xLst(3)">${lines(3)}ثلاثة أسطر</button></div></div>
<div class="grp"><h3>إجراء السحب لقائمة المحادثات</h3><div id="swg">${xSwpHTML()}</div></div><p class="note">اسحب المحادثة نحو اليسار في قائمة المحادثات لتنفيذ الإجراء المختار.</p>
<div class="grp">${xSw('noAnim', 'تقليل الحركة', 'إيقاف الانتقالات والتأثيرات الحركية لتوفير الطاقة')}${xSw('entSend', 'الإرسال بمفتاح الإدخال', 'زر Enter في لوحة مفاتيح الجوال يرسل الرسالة بدل سطر جديد')}</div><div style="height:30px"></div>`);
}
look = xLook;

/* ===== قائمة المحادثات: مجلدات، تثبيت، إخفاء، سحب ===== */
const xFolds = () => S.fold || (S.fold = []);
(function () { // استرجاع تثبيت/كتم المحادثات المحفوظ
  Object.entries(S.cst || {}).forEach(([id, o]) => { const c = C.find(x => x.id == id); if (c) Object.assign(c, o); });
})();
const xChips = () => `<div class="chips">${[['all', 'الكل'], ...xFolds().map(f => ['f:' + f.id, f.n]), ['p', 'شخصي'], ['g', 'مجموعات'], ['c', 'قنوات'], ['b', 'بوتات']].map(f => `<button class="chip ${filt == f[0] ? 'on' : ''}" onclick="filt='${f[0]}';route()">${esc(f[1])}</button>`).join('')}</div>`;
const _chats = V.chats;
V.chats = function () {
  const f0 = filt, isF = /^f:/.test(filt);
  if (isF) filt = 'all';
  let h; try { h = _chats(); } finally { filt = f0; }
  const hid = S.hid || [], fo = isF ? xFolds().find(f => 'f:' + f.id == filt) : null, rows = [];
  if (isF && !fo) filt = 'all';
  h = h.replace(/<div class="chips">[\s\S]*?<\/div>/, xChips());
  h = h.replace(/<a class="li" href="#\/chat\/([^"]+)">[\s\S]*?<\/a>/g, (m, id) => {
    if (!hid.includes(id) && (!fo || fo.ids.includes(id))) rows.push([id, m.replace('<a class="li"', `<a class="li" data-cid="${id}"`)]);
    return '';
  });
  const pin = id => (C.find(c => c.id == id) || {}).pin ? 1 : 0;
  rows.sort((a, b) => pin(b[0]) - pin(a[0]));
  return h.replace('<div class="body">', '<div class="body">' + (rows.map(r => r[1]).join('') || (h.includes('لا توجد محادثات') ? '' : '<div class="empty">لا توجد محادثات</div>')));
};

function xCst(c, o) { Object.assign(c, o); S.cst = S.cst || {}; S.cst[c.id] = { ...(S.cst[c.id] || {}), ...o }; save(); }
function xSwAct(id) {
  const c = C.find(x => x.id == id); if (!c) return;
  const a = S.swp || 'none';
  if (a == 'pin') { xCst(c, { pin: c.pin ? 0 : 1 }); route(); toast(c.pin ? 'تم تثبيت المحادثة' : 'أُلغي التثبيت'); }
  else if (a == 'mute') { xCst(c, { mute: c.mute ? 0 : 1 }); route(); toast(c.mute ? 'تم كتم المحادثة' : 'أُلغي الكتم'); }
  else if (a == 'read') { xCst(c, { u: 0 }); route(); toast('تم تحديد المحادثة كمقروءة'); }
  else if (a == 'folder') xFolderPick(id);
  else if (a == 'del') sheet(`<div style="padding:6px 18px 16px"><h3>حذف المحادثة</h3><p class="note" style="padding:8px 0 14px">سيتم حذف المحادثة مع «${esc(c.n)}» من قائمتك.</p><button type="button" class="btn" style="background:var(--red);color:#fff" onclick="xHide('${id}')">حذف</button></div>`);
}
function xHide(id) { (S.hid = S.hid || []).push(id); save(); closeSh(); route(); toast('تم حذف المحادثة'); }
function xSwipe() {
  document.querySelectorAll('.li[data-cid]').forEach(el => {
    let x0 = 0, y0 = 0, dx = 0, act = 0;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; act = (S.swp || 'none') != 'none'; }, { passive: true });
    el.addEventListener('touchmove', e => {
      if (!act) return; dx = e.touches[0].clientX - x0;
      if (Math.abs(e.touches[0].clientY - y0) > Math.abs(dx)) { act = 0; el.style.transform = ''; return; }
      el.style.transform = dx < 0 ? 'translateX(' + Math.max(dx, -120) + 'px)' : '';
    }, { passive: true });
    el.addEventListener('touchend', () => { el.style.transform = ''; if (act && dx < -80) { el.dataset.sw = 1; xSwAct(el.dataset.cid); } act = 0; });
    el.addEventListener('click', e => { if (el.dataset.sw) { e.preventDefault(); e.stopPropagation(); delete el.dataset.sw; } }, true);
  });
}

/* ===== مجلدات المحادثات ===== */
let xFE = null;
function xFolders() {
  const f = xFolds();
  return xPage('مجلدات المحادثات', `<div class="grp" style="text-align:center;padding:22px"><div style="color:var(--p)">${I('fold', 64)}</div><p style="margin-top:12px;line-height:1.8;color:var(--mu)">أنشئ مجلدات لفرز المحادثات والتنقل بينها بسرعة من شريط الأقسام في الشاشة الرئيسية.</p></div>
<div class="grp"><h3>مجلداتي</h3><div class="row"><span class="x">كل المحادثات<small>القسم الافتراضي</small></span></div>${f.map(x => `<button type="button" class="row" onclick="xFolderEdit('${x.id}')"><span class="x">${esc(x.n)}<small>${x.ids.length} محادثة</small></span><span class="ch">${I('cl', 20)}</span></button>`).join('')}
<button type="button" class="row" style="color:var(--p)" onclick="xFolderEdit()"><span class="ic">${I('plus', 20)}</span><span class="x">إنشاء مجلد جديد</span></button></div>
<p class="note">حتى 10 مجلدات. يمكنك أيضاً نقل محادثة إلى مجلد بسحبها إن اخترت إجراء «تغيير المجلد» من إعدادات المحادثات.</p>`);
}
function xFolderEdit(id) {
  const f = id ? xFolds().find(x => x.id == id) : null;
  if (!f && xFolds().length >= 10) return toast('الحد الأقصى 10 مجلدات');
  xFE = f ? { id: f.id, n: f.n, ids: [...f.ids] } : { id: '', n: '', ids: [] };
  go('s/fedit');
}
function xFedit() {
  if (!xFE) return xFolders();
  return xPage(xFE.id ? 'تعديل المجلد' : 'مجلد جديد', `<div class="grp"><h3>الاسم</h3><input id="xfn" class="fl2" value="${esc(xFE.n)}" maxlength="20" placeholder="اسم المجلد" autocomplete="off" oninput="xFE.n=this.value"></div>
<div class="grp"><h3>المحادثات المضمّنة</h3>${C.map(c => `<div class="row" onclick="xFeTog('${c.id}',this)" role="switch">${av(c.c, c.l || c.n, 40)}<span class="x">${esc(c.n)}</span><span class="sw ${xFE.ids.includes(c.id) ? 'on' : ''}"></span></div>`).join('')}</div>
<div style="padding:14px 18px"><button type="button" class="btn" onclick="xFeSave()">حفظ</button></div>${xFE.id ? `<div class="grp"><button type="button" class="row dg" onclick="xFeDel()"><span class="x">حذف المجلد</span></button></div>` : ''}<div style="height:30px"></div>`);
}
function xFeTog(id, el) { const i = xFE.ids.indexOf(id); i < 0 ? xFE.ids.push(id) : xFE.ids.splice(i, 1); el.querySelector('.sw').classList.toggle('on', i < 0); }
function xFeSave() {
  const n = (xFE.n || '').trim();
  if (!n) return toast('أدخل اسم المجلد');
  if (xFolds().some(f => f.id != xFE.id && f.n == n)) return toast('يوجد مجلد بهذا الاسم');
  if (xFE.id) { const f = xFolds().find(x => x.id == xFE.id); f.n = n; f.ids = xFE.ids; }
  else xFolds().push({ id: Math.random().toString(36).slice(2, 8), n, ids: xFE.ids });
  save(); xFE = null; back(); toast('تم حفظ المجلد');
}
function xFeDel() {
  sheet(`<div style="padding:6px 18px 16px"><h3>حذف المجلد</h3><p class="note" style="padding:8px 0 14px">لن تُحذف المحادثات، فقط المجلد.</p><button type="button" class="btn" style="background:var(--red);color:#fff" onclick="xFeDel2()">حذف</button></div>`);
}
function xFeDel2() { S.fold = xFolds().filter(f => f.id != xFE.id); if (filt == 'f:' + xFE.id) filt = 'all'; save(); xFE = null; closeSh(); back(); toast('تم حذف المجلد'); }
function xFolderPick(id) {
  const c = C.find(x => x.id == id), f = xFolds();
  sheet(`<div style="padding:6px 18px 16px"><h3 style="margin-bottom:6px">${esc(c.n)}</h3>${f.length ? f.map(x => `<div class="row" onclick="xFolderTog('${x.id}','${id}',this)" role="switch"><span class="x">${esc(x.n)}</span><span class="sw ${x.ids.includes(id) ? 'on' : ''}"></span></div>`).join('') : '<p class="note" style="padding:8px 0">لا توجد مجلدات بعد.</p>'}<div style="height:10px"></div><button type="button" class="btn" onclick="closeSh();xFolderEdit()">مجلد جديد</button></div>`);
}
function xFolderTog(fid, id, el) { const f = xFolds().find(x => x.id == fid), i = f.ids.indexOf(id); i < 0 ? f.ids.push(id) : f.ids.splice(i, 1); el.querySelector('.sw').classList.toggle('on', i < 0); save(); }

/* ===== التخزين واستهلاك البيانات ===== */
function xNet(s, r) {
  const n = S.net || (S.net = { since: Date.now(), all: [0, 0], cell: [0, 0], wifi: [0, 0] });
  n.all[0] += s; n.all[1] += r;
  const t = (navigator.connection || {}).type, k = t == 'cellular' ? 'cell' : t == 'wifi' ? 'wifi' : null;
  if (k) { n[k][0] += s; n[k][1] += r; }
  save();
}
const XCOL = ['#6c4df6', '#22b455', '#f59e0b', '#ef4b5f', '#12b5b0'];
function xDonut(parts, center) {
  const tot = parts.reduce((a, p) => a + p[1], 0) || 1, R = 70, L = 2 * Math.PI * R; let off = 0;
  const arcs = parts.map((p, i) => { const l = L * p[1] / tot, s = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${XCOL[i % 5]}" stroke-width="26" stroke-dasharray="${l} ${L - l}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"/>`; off += l; return s; }).join('');
  return `<svg class="donut" width="180" height="180" viewBox="0 0 180 180"><circle r="${R}" cx="90" cy="90" fill="none" stroke="var(--ln)" stroke-width="26"/>${arcs}<text x="90" y="92" text-anchor="middle" font-size="22" font-weight="700" fill="currentColor">${center}</text></svg>`;
}
function xStorage() { setTimeout(xStorFill, 0); return xPage('استخدام التخزين', '<div id="xs" class="empty">جارٍ الحساب…</div>'); }
async function xStorFill() {
  let lsB = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); lsB += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) { }
  let est = {}; try { est = await navigator.storage.estimate(); } catch (e) { }
  const d = est.usageDetails || {}, cache = d.caches || 0, idb = d.indexedDB || 0, mem = JSON.stringify(M).length;
  const parts = [['التخزين المحلي', lsB], ['الذاكرة المؤقتة', cache], ['قاعدة البيانات', idb], ['رسائل ووسائط الجلسة', mem]];
  const tot = parts.reduce((a, p) => a + p[1], 0), e = $('#xs'); if (!e) return;
  S.stz = xSize(tot); save();
  e.className = ''; e.innerHTML = `${xDonut(parts, xSize(tot))}<div class="grp">${parts.map((p, i) => `<div class="row"><span class="dot" style="background:${XCOL[i]}"></span><span class="x">${p[0]}</span><span class="v">${xSize(p[1])}</span></div>`).join('')}
<div style="padding:10px 18px"><button type="button" class="btn" onclick="xClearCache()">مسح الذاكرة المؤقتة</button></div></div><p class="note">تُمسح الذاكرة المؤقتة فقط؛ لا تُحذف رسائلك ولا بيانات حسابك.${est.quota ? ' المساحة المتاحة للتطبيق: ' + xSize(est.quota) + '.' : ''}</p>`;
}
async function xClearCache() {
  let n = 0; try { for (const k of await caches.keys()) { await caches.delete(k); n++; } } catch (e) { }
  toast(n ? 'تم مسح الذاكرة المؤقتة' : 'لا توجد ذاكرة مؤقتة لمسحها'); xStorFill();
}
let xNT = 0;
function xNetuse() {
  const n = S.net || { since: Date.now(), all: [0, 0], cell: [0, 0], wifi: [0, 0] };
  return xPage('استهلاك البيانات', `<div class="grp"><div class="seg" id="xnt">${['الكل', 'الجوال', 'الواي فاي'].map((t, i) => `<button class="${xNT == i ? 'on' : ''}" onclick="xNetTab(${i})">${t}</button>`).join('')}</div><div id="xnc">${xNetBody(n)}</div></div>
<div class="grp"><button type="button" class="row dg" onclick="xNetReset()"><span class="x">إعادة تعيين الإحصائيات</span></button></div><p class="note">تُحتسب هنا بيانات اتصال همسة بالخادم فقط (تسجيل الدخول والحساب والجلسات)، وهي أرقام تقريبية. إحصاء الجوال والواي فاي يتطلب دعم المتصفح لنوع الشبكة.</p>`);
}
function xNetBody(n) {
  const k = ['all', 'cell', 'wifi'][xNT], v = n[k] || [0, 0];
  return `${xDonut([['المرسَل', v[0]], ['المستقبَل', v[1]]], xSize(v[0] + v[1]))}<div class="row"><span class="dot" style="background:${XCOL[0]}"></span><span class="x">المرسَل</span><span class="v">${xSize(v[0])}</span></div><div class="row"><span class="dot" style="background:${XCOL[1]}"></span><span class="x">المستقبَل</span><span class="v">${xSize(v[1])}</span></div><p class="note">منذ ${new Date(n.since).toLocaleDateString('ar-IQ')}</p>`;
}
function xNetTab(i) { xNT = i; document.querySelectorAll('#xnt button').forEach((b, j) => b.classList.toggle('on', i == j)); $('#xnc').innerHTML = xNetBody(S.net || { since: Date.now(), all: [0, 0], cell: [0, 0], wifi: [0, 0] }); }
function xNetReset() { S.net = null; save(); route(); toast('تمت إعادة التعيين'); }

/* ===== الحذف التلقائي للرسائل ===== */
const xAdLabel = s => !s ? 'معطّلة' : s % 2592000 == 0 && s <= 2592000 * 3 ? (s / 2592000) + ' شهر' : s % 604800 == 0 ? (s / 604800) + ' أسبوع' : s % 86400 == 0 ? (s / 86400) + ' يوم' : s % 3600 == 0 ? (s / 3600) + ' ساعة' : Math.round(s / 60) + ' دقيقة';
function xAutodel() {
  const o = [[0, 'إيقاف'], [86400, 'بعد يوم واحد'], [604800, 'بعد أسبوع واحد'], [2592000, 'بعد شهر واحد']], ad = S.ad || 0, std = o.some(x => x[0] == ad);
  return xPage('الحذف التلقائي للرسائل', `<div class="grp" style="text-align:center;padding:22px"><div style="color:var(--p)">${I('timer', 64)}</div></div>
<div class="grp"><h3>مؤقت التدمير الذاتي</h3>${o.map(x => xRd(ad == x[0], x[1], `xAdSet(${x[0]})`)).join('')}${xRd(!std, 'تعيين وقت مخصص' + (!std ? ' · ' + xAdLabel(ad) : ''), 'xAdCustom()')}</div>
<p class="note">إذا تم تفعيله، تُحذف رسائلك الجديدة تلقائياً بعد مرور المدة المختارة من إرسالها. <a class="lnk" href="javascript:xAdApply()">تطبيق هذا الإعداد على رسائلي الحالية</a></p>`);
}
function xAdSet(s) { S.ad = s; save(); route(); toast(s ? 'تم تفعيل الحذف التلقائي' : 'تم إيقاف الحذف التلقائي'); }
function xAdCustom() {
  sheet(`<div style="padding:6px 18px 16px"><h3>وقت مخصص</h3><div class="frow" style="margin:10px 0 14px"><div class="fcol"><input id="xan" class="in" type="number" inputmode="numeric" min="1" value="1"></div><div class="fcol"><select id="xau" class="in"><option value="60">دقائق</option><option value="3600">ساعات</option><option value="86400" selected>أيام</option></select></div></div><button type="button" class="btn" onclick="xAdCustomGo()">حفظ</button></div>`);
}
function xAdCustomGo() {
  const s = Math.floor(+$('#xan').value * +$('#xau').value);
  if (!(s >= 60 && s <= 365 * 86400)) return toast('من دقيقة واحدة إلى 365 يوماً');
  closeSh(); xAdSet(s);
}
function xAdApply() {
  let n = 0; for (const id in M) (M[id] || []).forEach(m => { if (m.out && !m.ty) { m.exp = S.ad ? Date.now() + S.ad * 1000 : 0; n++; } });
  toast(S.ad ? 'تم تطبيق الإعداد على ' + n + ' رسالة' : 'فعّل مؤقتاً أولاً');
}
function xStamp() { for (const id in M) (M[id] || []).forEach(m => { if (m.out && !m.ty && !m._o && m.exp === undefined) m.exp = S.ad ? Date.now() + S.ad * 1000 : 0; }); }
function xPurge() {
  const t = Date.now(); let ch = 0;
  for (const id in M) { const a = M[id]; if (!Array.isArray(a)) continue; const b = a.filter(m => !(m.exp && m.exp <= t)); if (b.length != a.length) { M[id] = b; ch = 1; } }
  if (ch && /^chat\//.test(R)) keep();
}
for (const id in M) (M[id] || []).forEach(m => { m._o = 1; });
setInterval(() => { xStamp(); xPurge(); }, 5000);

/* ===== رمز القفل ===== */
let xLK = null, xLKbad = 0, xLKwait = 0, xHidden = 0;
const xB64 = u => btoa(String.fromCharCode(...u)), xUn = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function xHash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return xB64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, hash: 'SHA-256', iterations: 150000 }, k, 256)));
}
function xLockShow(mode, cb) { xLK = { mode, buf: '', cb, first: '' }; xLockUI(); }
function xLockUI(err) {
  const m = xLK.mode, T = { unlock: ['أدخل رمز القفل', 'لفتح همسة'], verify: ['أدخل رمز القفل الحالي', ''], new: ['أنشئ رمز قفل', 'أدخل 4 أرقام لفتح همسة'], confirm: ['أعد إدخال الرمز', 'للتأكيد'] }[m];
  let o = $('#lk'); if (!o) { o = document.createElement('div'); o.id = 'lk'; document.body.appendChild(o); }
  o.innerHTML = `<div style="color:var(--p)">${I('lock', 56)}</div><h2 style="margin-top:16px">${T[0]}</h2><p style="color:var(--mu);margin-top:6px;text-align:center">${T[1]}</p><div class="lk-dots${err ? ' sk' : ''}">${[0, 1, 2, 3].map(i => `<i class="${i < xLK.buf.length ? 'on' : ''}"></i>`).join('')}</div><div class="lk-err" id="lke">${err || ''}</div>
<div class="lk-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" onclick="xKey('${n}')">${n}</button>`).join('')}<button type="button" onclick="xLkCancel()" style="font-size:16px">${m == 'unlock' ? '' : 'إلغاء'}</button><button type="button" onclick="xKey('0')">0</button><button type="button" onclick="xKey('b')" aria-label="حذف">⌫</button></div>${m == 'unlock' || m == 'verify' ? '<button type="button" class="lk-fg" onclick="xLkForgot()">نسيت الرمز؟</button>' : ''}`;
}
async function xLkForgot() {
  if (!S.tk) return;
  try { const j = await api('/me/lock/reset', { b: {} }); xLkOtp(j); } catch (e) { er(e); }
}
function xLkOtp(j) {
  const o = $('#lk'); if (!o) return;
  o.innerHTML = `<div style="color:var(--p)">${I('lock', 56)}</div><h2 style="margin-top:16px">إلغاء رمز القفل</h2><p style="color:var(--mu);margin-top:6px;text-align:center;line-height:1.8">أرسلنا رمز تحقق إلى واتساب على رقم حسابك<br><b dir="ltr">${esc(S.tel || '')}</b>${j && j.demoCode ? `<br><small>(تجريبي: ${j.demoCode})</small>` : ''}</p><input class="in" id="lkc" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="رمز التحقق" style="width:240px;margin-top:18px;text-align:center;font-size:22px;letter-spacing:6px"><button type="button" class="btn" style="margin-top:14px;width:240px" onclick="xLkOtpGo()">تأكيد</button><button type="button" class="lk-fg" onclick="xLockUI()">رجوع</button>`;
  setTimeout(() => { const e = $('#lkc'); e && e.focus(); }, 50);
}
async function xLkOtpGo() {
  const code = (($('#lkc') || {}).value || '').trim(); if (code.length < 4 || BUSY) return; BUSY = 1;
  try { const r = await api('/me/lock/reset/verify', { b: { code } }); BUSY = 0; applyMe(r.user); xLkClose(); route(); toast('تم إلغاء رمز القفل، يمكنك تعيين رمز جديد من الإعدادات'); } catch (e) { BUSY = 0; er(e); }
}
function xLkCancel() { if (xLK && xLK.mode != 'unlock') xLkClose(); }
function xLkClose() { const o = $('#lk'); o && o.remove(); xLK = null; }
function xKey(k) {
  if (!xLK || Date.now() < xLKwait) return;
  if (k == 'b') xLK.buf = xLK.buf.slice(0, -1); else if (xLK.buf.length < 4) xLK.buf += k;
  xLockUI(); if (xLK.buf.length == 4) setTimeout(xLkDone, 120);
}
async function xLkDone() {
  if (!xLK) return; const m = xLK.mode, pin = xLK.buf;
  if (m == 'unlock' || m == 'verify') {
    const ok = (await xHash(pin, xUn(S.lock.s))) == S.lock.h;
    if (!ok) { xLKbad++; xLK.buf = ''; if (xLKbad >= 5) { xLKbad = 0; xLKwait = Date.now() + 30000; return xLockUI('محاولات كثيرة، انتظر 30 ثانية'); } return xLockUI('الرمز غير صحيح'); }
    xLKbad = 0; const cb = xLK.cb; xLkClose(); if (cb) cb(); return;
  }
  if (m == 'new') { xLK.first = pin; xLK.buf = ''; xLK.mode = 'confirm'; return xLockUI(); }
  if (m == 'confirm') {
    if (pin != xLK.first) { xLK.mode = 'new'; xLK.buf = ''; return xLockUI('الرمزان غير متطابقين، حاول مجدداً'); }
    const salt = crypto.getRandomValues(new Uint8Array(16)), lk = { s: xB64(salt), h: await xHash(pin, salt) };
    try { await api('/me/lock', { m: 'PUT', b: lk }); } catch (e) { xLkClose(); return er(e); }
    S.lock = lk; save(); xLkClose(); route(); toast('تم تفعيل رمز القفل');
  }
}
document.addEventListener('keydown', e => { if (!$('#lk')) return; if (/^\d$/.test(e.key)) xKey(e.key); else if (e.key == 'Backspace') xKey('b'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) xHidden = Date.now();
  else if (S.lock && !$('#lk') && Date.now() - xHidden >= (S.lockAfter == null ? 60 : S.lockAfter) * 1000) xLockShow('unlock');
});
const xLAL = { 0: 'فوراً', 60: 'بعد دقيقة', 300: 'بعد 5 دقائق', 3600: 'بعد ساعة', 18000: 'بعد 5 ساعات' };
function xLockPage() {
  const on = !!S.lock, ok = !(window.crypto && crypto.subtle);
  return xPage('رمز القفل', `<div class="grp" style="text-align:center;padding:22px"><div style="color:var(--p)">${I('lock', 64)}</div><p style="margin-top:12px;line-height:1.8;color:var(--mu)">عند التفعيل يُطلب منك إدخال 4 أرقام لفتح همسة.</p></div>
<div class="grp">${on ? `<button type="button" class="row" onclick="xLockShow('verify',xLockChange)"><span class="x">تغيير الرمز</span></button><button type="button" class="row dg" onclick="xLockShow('verify',xLockOff)"><span class="x">إيقاف رمز القفل</span></button><button type="button" class="row" onclick="xLockAfter()"><span class="x">القفل التلقائي<small>${xLAL[S.lockAfter == null ? 60 : S.lockAfter] || ''}</small></span><span class="ch">${I('cl', 20)}</span></button>` : `<button type="button" class="row" style="color:var(--p)" ${ok ? 'onclick="toast(\'يتطلب اتصالاً آمناً (HTTPS)\')"' : 'onclick="xLockShow(\'new\')"'}><span class="x">تفعيل رمز القفل</span></button>`}</div>
<p class="note">الرمز مرتبط بحسابك ويعمل على أي جهاز تدخل منه بهذا الحساب، ولا يؤثر على الحسابات الأخرى. إن نسيته اضغط «نسيت الرمز؟» ليصلك رمز تحقق على واتساب على رقم حسابك.</p>`);
}
function xLockChange() { xLockShow('new'); }
async function xLockOff() { try { await api('/me/lock', { m: 'DELETE', b: {} }); } catch (e) { return er(e); } S.lock = null; save(); route(); toast('تم إيقاف رمز القفل'); }
function xLockAfter() {
  sheet(`<div style="padding:6px 18px 16px"><h3>القفل التلقائي</h3>${Object.entries(xLAL).map(([k, t]) => xRd((S.lockAfter == null ? 60 : S.lockAfter) == k, t, `S.lockAfter=${k};save();closeSh();route()`)).join('')}</div>`);
}
if (S.lock && S.tk && window.crypto && crypto.subtle) xLockShow('unlock');

/* ===== ربط الصفحات ===== */

/* ===== إشعارات الويب (Firebase Cloud Messaging) ===== */
const XFB = { apiKey: 'AIzaSyChVk7i6GslBRw-ubc5qwvYekhj-t1fGQY', authDomain: 'hamsa-cf89a.firebaseapp.com', projectId: 'hamsa-cf89a', storageBucket: 'hamsa-cf89a.firebasestorage.app', messagingSenderId: '876905313955', appId: '1:876905313955:web:1a164b765f09d6eb5c7116' };
const XVAPID = 'BKoVR7KrKP4aOJr8_kR-NzZmb1tDQuTu-michkveaYX_L3VbiDnPuqQjc39LDgfJ35YmaCPS6E6fc6ejpYarRsY';
const xScr = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.appendChild(s); });
async function xFcm() {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) throw new Error('unsupported');
  if (!window.firebase) { const b = 'https://www.gstatic.com/firebasejs/10.12.2/'; await xScr(b + 'firebase-app-compat.js'); await xScr(b + 'firebase-messaging-compat.js'); }
  if (!firebase.apps.length) firebase.initializeApp(XFB);
  const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  return firebase.messaging().getToken({ vapidKey: XVAPID, serviceWorkerRegistration: reg });
}
async function xPushOn() {
  if (BUSY) return; BUSY = 1;
  try {
    if (!('Notification' in window)) throw new Error('unsupported');
    if (await Notification.requestPermission() != 'granted') { BUSY = 0; return toast('الإشعارات غير مسموحة، فعّلها من إعدادات المتصفح'); }
    const t = await xFcm(); if (!t) throw new Error('notoken');
    await api('/me/push', { b: { token: t } }); S.pushTk = t; save(); BUSY = 0; toast('تم تفعيل الإشعارات'); route();
  } catch (e) { BUSY = 0; toast(e && e.m ? e.m : 'تعذّر تفعيل الإشعارات على هذا الجهاز'); }
}
async function xPushOff() {
  try { if (S.pushTk) await api('/me/push', { b: { token: S.pushTk, on: false } }); S.pushTk = ''; save(); toast('تم إيقاف الإشعارات'); route(); } catch (e) { er(e); }
}
async function xPushTest() { try { await api('/me/push/test', { b: {} }); toast('أُرسل الإشعار، سيصلك خلال ثوانٍ'); } catch (e) { er(e); } }
const xPushState = () => ('Notification' in window && Notification.permission == 'granted' && S.pushTk) ? 1 : 0;
function xPush() {
  const on = xPushState();
  return xPage('إشعارات هذا الجهاز', `<div class="grp" style="text-align:center;padding:22px"><div style="color:var(--p)">${I('horn', 64)}</div><p style="margin:12px 0 0;line-height:1.8">${on ? 'إشعارات هذا الجهاز مفعّلة.' : 'فعّل الإشعارات ليصلك تنبيه حتى عندما يكون التطبيق مغلقاً.'}</p></div>
<div class="grp">${on ? `<button class="row" style="color:var(--p)" onclick="xPushTest()"><span class="x">إرسال إشعار تجريبي</span></button><button class="row dg" onclick="xPushOff()"><span class="x">إيقاف إشعارات هذا الجهاز</span></button>` : `<button class="row" style="color:var(--p)" onclick="xPushOn()"><span class="x">تفعيل الإشعارات</span></button>`}</div>`);
}

/* ===== رمز QR (بايت، تصحيح M، الإصدارات 1–10) ===== */
function xQR(text) {
  const data = [...new TextEncoder().encode(text)], DC = [16, 28, 44, 64, 86, 108, 124, 154, 182, 216], EC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const AL = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  let v = 0; while (v < 10 && 12 + (v < 9 ? 0 : 8) + 8 * data.length > 8 * DC[v]) v++;
  if (v >= 10) return null;
  const bits = [], put = (n, l) => { for (let i = l - 1; i >= 0; i--) bits.push((n >> i) & 1); };
  put(4, 4); put(data.length, v < 9 ? 8 : 16); data.forEach(b => put(b, 8));
  put(0, Math.min(4, 8 * DC[v] - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xEC; cw.length < DC[v]; p ^= 0xEC ^ 0x11) cw.push(p);
  const ex = [1], lg = []; for (let i = 0, x = 1; i < 255; i++) { ex[i] = x; lg[x] = i; x <<= 1; if (x > 255) x ^= 0x11D; }
  const mul = (a, b) => a && b ? ex[(lg[a] + lg[b]) % 255] : 0, ec = EC[v];
  let g = [1]; for (let i = 0; i < ec; i++) { const n = new Array(g.length + 1).fill(0); g.forEach((c, j) => { n[j] ^= c; n[j + 1] ^= mul(c, ex[i]); }); g = n; }
  const nb = NB[v], sl = Math.floor(DC[v] / nb), nl = DC[v] % nb, blocks = [], ecs = []; let pos = 0;
  for (let i = 0; i < nb; i++) {
    const d = cw.slice(pos, pos += sl + (i >= nb - nl ? 1 : 0)), r = new Array(ec).fill(0);
    d.forEach(b => { const f = b ^ r.shift(); r.push(0); g.slice(1).forEach((c, j) => r[j] ^= mul(c, f)); });
    blocks.push(d); ecs.push(r);
  }
  const fin = []; for (let i = 0; i <= sl; i++) blocks.forEach(b => i < b.length && fin.push(b[i])); for (let i = 0; i < ec; i++) ecs.forEach(r => fin.push(r[i]));
  const fb = []; fin.forEach(b => put2(b)); function put2(n) { for (let i = 7; i >= 0; i--) fb.push((n >> i) & 1); }
  const N = 21 + 4 * v, M = Array.from({ length: N }, () => new Array(N).fill(0)), F = Array.from({ length: N }, () => new Array(N).fill(0));
  const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < N && y < N) { M[y][x] = d ? 1 : 0; F[y][x] = 1; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 == 0); set(i, 6, i % 2 == 0); }
  [[3, 3], [N - 4, 3], [3, N - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d != 4 && d != 2); } });
  const al = AL[v]; al.forEach((ax, i) => al.forEach((ay, j) => { if ((i == 0 && j == 0) || (i == 0 && j == al.length - 1) || (i == al.length - 1 && j == 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) != 1); }));
  const fmt = mk => { const d = mk; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412, bt = i => (b >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bt(i)); set(8, 7, bt(6)); set(8, 8, bt(7)); set(7, 8, bt(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bt(i));
    for (let i = 0; i < 8; i++) set(N - 1 - i, 8, bt(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, bt(i)); set(8, N - 8, 1); };
  fmt(0);
  if (v >= 6) { const ver = v + 1; let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1F25); const b = (ver << 12) | r; for (let i = 0; i < 18; i++) { const d = (b >> i) & 1, a = N - 11 + i % 3, c2 = Math.floor(i / 3); set(a, c2, d); set(c2, a, d); } }
  let k = 0; const dm = Array.from({ length: N }, () => new Array(N).fill(0));
  for (let x = N - 1, up = 1; x > 0; x -= 2, up ^= 1) { if (x == 6) x--; for (let i = 0; i < N; i++) { const y = up ? N - 1 - i : i; for (let c2 = 0; c2 < 2; c2++) { const xx = x - c2; if (!F[y][xx]) { dm[y][xx] = k < fb.length ? fb[k] : 0; k++; } } } }
  const MK = [(x, y) => (x + y) % 2 == 0, (x, y) => y % 2 == 0, (x, y) => x % 3 == 0, (x, y) => (x + y) % 3 == 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 == 0, (x, y) => x * y % 2 + x * y % 3 == 0, (x, y) => (x * y % 2 + x * y % 3) % 2 == 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 == 0];
  const pen = m => { let p = 0; for (let t = 0; t < 2; t++) for (let a = 0; a < N; a++) { let run = 1; for (let b = 1; b < N; b++) { const cur = t ? m[b][a] : m[a][b], prev = t ? m[b - 1][a] : m[a][b - 1]; if (cur == prev) { run++; if (run == 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) if (m[y][x] == m[y][x + 1] && m[y][x] == m[y + 1][x] && m[y][x] == m[y + 1][x + 1]) p += 3;
    let dk = 0; m.forEach(r => r.forEach(c2 => dk += c2)); return p + Math.floor(Math.abs(dk * 20 - N * N * 10) / (N * N)) * 10; };
  let best = null, bp = 1e9, bm = 0;
  for (let mk = 0; mk < 8; mk++) { const m = M.map((r, y) => r.map((c2, x) => F[y][x] ? c2 : dm[y][x] ^ (MK[mk](x, y) ? 1 : 0))), p = pen(m); if (p < bp) { bp = p; best = m; bm = mk; } }
  best.forEach((r, y) => r.forEach((c2, x) => { M[y][x] = c2; })); fmt(bm);
  return M;
}
function xQrSvg(text, px) {
  const m = xQR(text); if (!m) return '';
  const n = m.length, d = m.map((r, y) => r.map((c, x) => c ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('');
  return `<svg viewBox="0 0 ${n + 8} ${n + 8}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="رمز QR"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
const xLink = u => location.origin + '/#/u/' + u;
function xMyQr() {
  const u = S.un || '';
  if (!u) return xPage('رمز QR', '<p class="note">أكمل ملفك الشخصي أولاً.</p>');
  return xPage('رمز QR الخاص بك', `<div class="grp" style="text-align:center;padding:22px"><div class="qrb">${xQrSvg(xLink(u), 240)}<b dir="ltr">@${esc(u)}</b></div><p class="note" style="margin-top:12px">امسح الرمز أو افتح الرابط لعرض ملفك الشخصي على همسة.</p></div>
<div class="grp"><button class="row" style="color:var(--p)" onclick="xCopyLink()"><span class="x">نسخ رابط الملف الشخصي</span></button><button class="row" style="color:var(--p)" onclick="xShareLink()"><span class="x">مشاركة</span></button></div>`);
}
async function xCopyLink() { try { await navigator.clipboard.writeText(xLink(S.un)); toast('تم نسخ الرابط'); } catch (e) { prompt('انسخ الرابط', xLink(S.un)); } }
function xShareLink() { if (navigator.share) navigator.share({ title: 'همسة', url: xLink(S.un) }).catch(() => {}); else xCopyLink(); }
const XPC = ['#7c5cf6', '#2f9bf0', '#22b455', '#f59e0b', '#ef4b5f', '#12b5b0', '#ec4899', '#475569'];
function xProfMenu() {
  sheet(`<div class="grp" style="margin:0"><button class="row" onclick="closeSh();xProfColor()"><span class="ic">${I('smile', 20)}</span><span class="x">تغيير لون الملف الشخصي</span></button><button class="row" onclick="closeSh();userSheet()"><span class="ic">${I('user', 20)}</span><span class="x">تغيير اسم المستخدم</span></button><button class="row" onclick="closeSh();xCopyLink()"><span class="ic">${I('link', 20)}</span><span class="x">نسخ رابط الملف الشخصي</span></button></div>`);
}
function xProfColor() {
  sheet(`<h3 style="margin:8px 0">لون الملف الشخصي</h3><div class="swt">${XPC.map(c => `<button type="button" aria-label="${c}" style="background:${c}" onclick="S.pc='${c}';save();closeSh();route()"></button>`).join('')}<button type="button" class="opt2" onclick="S.pc='';save();closeSh();route()">افتراضي</button></div>`);
}
const _vSettings = V.settings;
V.settings = function () {
  let h = _vSettings.apply(this, arguments);
  h = h.replace("onclick=\"toast('خيارات إضافية')\"", 'onclick="xProfMenu()"').replace("onclick=\"toast('رمز QR الخاص بك')\"", "onclick=\"go('s/myqr')\"");
  if (S.pc) h = h.replace('<div class="prof"', `<div class="prof pc" style="background:${S.pc}"`);
  return h;
};
/* ===== ملف مستخدم آخر عبر الرابط #/u/اسم ===== */
V.u = function (n) {
  n = String(n || '').toLowerCase(); setTimeout(() => xUFill(n), 0);
  return `<div class="hd">${bk()}<h1 style="font-size:22px">@${esc(n)}</h1></div><div class="body" id="set"><div id="upf" class="note">جارٍ التحميل…</div></div>`;
};
async function xUFill(n) {
  const e = $('#upf'); if (!e) return;
  if (!S.tk) { e.textContent = 'سجّل الدخول لعرض هذا الملف الشخصي.'; return; }
  try {
    const j = await api('/users/lookup?username=' + encodeURIComponent(n));
    e.outerHTML = `<div class="grp" style="text-align:center;padding:24px"><div style="display:flex;justify-content:center">${j.photo ? `<img src="${esc(j.photo)}" alt="" style="width:96px;height:96px;border-radius:50%;object-fit:cover">` : av('#7c5cf6', j.name, 96)}</div><h2 style="margin:12px 0 4px">${esc(j.name)}</h2><div dir="ltr" style="color:var(--p)">@${esc(j.username)}</div>${j.bio ? `<p style="margin:12px 0 0;line-height:1.8">${esc(j.bio)}</p>` : ''}</div>`;
  } catch (x) { e.textContent = (x && x.m) || 'لم يتم العثور على المستخدم'; }
}
/* ===== القنوات: انضمام وكتم الصوت بدل الكتابة (الكتابة للمشرفين والمالك فقط) ===== */
const _vChat = V.chat;
V.chat = function (id) {
  const h = _vChat.apply(this, arguments), c = C.find(x => x.id == id);
  if (!c || c.k != 'c' || c.adm) return h;
  const j = (S.cj || {})[id], mu = (S.cmu || {})[id];
  const main = j ? `<button type="button" class="mn1" onclick="xChMute('${id}')">${mu ? 'إلغاء كتم الصوت' : 'كتم الصوت'}</button>` : `<button type="button" class="mn1 jn" onclick="xChJoin('${id}')">انضمام</button>`;
  const bar = `<div class="cbar"><button type="button" class="rb" aria-label="بحث" onclick="xChSearch()">${I('search', 22)}</button>${main}<button type="button" class="rb" aria-label="هدية" onclick="gfOpen(xId())">🎁</button></div>`;
  return h.replace(/<form class="bar"[\s\S]*?<\/form>/, bar);
};
function xChSearch() {
  const o = $('.chs'); if (o) return o.remove();
  const d = document.createElement('div'); d.className = 'chs'; d.innerHTML = '<input class="in" id="chq" placeholder="بحث في القناة" style="width:100%">';
  document.querySelector('.hd').after(d); const q = $('#chq'); q.focus();
  q.oninput = () => { const v = q.value.trim(); document.querySelectorAll('#msgs .m[data-i]').forEach(e => { e.style.display = !v || e.textContent.includes(v) ? '' : 'none'; }); };
}
function xChJoin(id) { S.cj = S.cj || {}; S.cj[id] = 1; save(); toast('انضممت إلى القناة'); route(); }
function xChMute(id) { S.cmu = S.cmu || {}; S.cmu[id] = !S.cmu[id]; save(); toast(S.cmu[id] ? 'تم كتم القناة' : 'تم إلغاء الكتم'); route(); }

/* ===== الإعدادات مرتبطة بالحساب (لا بالجهاز) ===== */
const XK = ['acc', 'tp', 'rad', 'lst', 'swp', 'nightAuto', 'nf', 'nt', 'fs', 'theme', 'noAnim', 'entSend', 'fold', 'hid', 'cst', 'ad', 'lockAfter', 'pc', 'cj', 'cmu', 'mych', 'chs', 'autoplay'];
const xSnap = () => { const o = {}; XK.forEach(k => { if (S[k] !== undefined) o[k] = S[k]; }); return o; };
let xLast = '', xBoot = !!S.tk;
const _applyMe = applyMe;
applyMe = function (u) {
  _applyMe(u); if (!u) return; let sw = 0; const had = !!S.lock;
  if ('lock' in u) S.lock = u.lock || null;
  if (xBoot) { xBoot = false; if (S.lock && !had && !$('#lk') && window.crypto && crypto.subtle) xLockShow('unlock'); }
  if (u.id) {
    if (S.xsUid === undefined) S.xsUid = u.id;
    else if (S.xsUid !== u.id) { XK.forEach(k => delete S[k]); S.xsUid = u.id; xLast = ''; sw = 1; }
    if (u.xs) { XK.forEach(k => delete S[k]); Object.assign(S, u.xs); xLast = JSON.stringify(xSnap()); sw = 1; }
    if (sw) { C.splice(0, C.length, ...C.filter(c => !c.own)); (S.mych || []).forEach(c => C.unshift(c)); }
  }
  if (S.me) { delete S.me.xs; delete S.me.lock; }
  save(); theme();
  if (!S.lock && xLK && xLK.mode == 'unlock') xLkClose();
};
setInterval(() => {
  if (!S.tk || !S.me || !S.xsUid) return; const j = JSON.stringify(xSnap()); if (j == xLast) return;
  xLast = j; api('/me/xs', { m: 'PUT', b: { v: xSnap() } }).catch(() => { xLast = ''; });
}, 2500);
const _logout = logout; logout = function () { S.lock = null; _logout(); };
const XP = { folders: xFolders, fedit: xFedit, storage: xStorage, netuse: xNetuse, autodel: xAutodel, myqr: xMyQr, push: xPush, lock: xLockPage };
const _page = page;
page = function (k) { if (XP[k]) return XP[k](); if (typeof xPrep == 'function') xPrep(k); return _page(k); };
function xPrep(k) {
  if (k == 'notif' && !PG.notif[1][0].xp) PG.notif[1].unshift({ h: 'إشعارات الجهاز', xp: 1, r: [{ i: 'horn', t: 'إشعارات هذا الجهاز', v: '', go: 's/push' }] });
  if (k == 'notif') PG.notif[1][0].r[0].v = xPushState() ? 'مفعّلة' : 'معطّلة';
  if (k == 'data') PG.data[1][0].r = [{ t: 'استخدام التخزين', v: S.stz || '', go: 's/storage' }, { t: 'استهلاك البيانات', v: S.net ? xSize(S.net.all[0] + S.net.all[1]) : '', go: 's/netuse' }];
  if (k == 'priv') {
    const sec = PG.priv[1][0].r;
    sec[1] = { i: 'timer', t: 'الحذف التلقائي للرسائل', v: xAdLabel(S.ad || 0), go: 's/autodel' };
    sec[2] = { i: 'lock', t: 'رمز القفل', v: S.lock ? 'مفعّل' : 'معطّلة', go: 's/lock' };
    if (typeof xPrepSrv == 'function') xPrepSrv();
  }
}
const _route = route;
route = function () { _route(); xStamp(); if ($('.li[data-cid]')) xSwipe(); };
{ const h = location.hash.match(/^#\/u\/([A-Za-z0-9_]{1,32})$/); if (h) R = 'u/' + h[1].toLowerCase(); }
route();
