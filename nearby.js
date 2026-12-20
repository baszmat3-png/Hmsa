/* همسة: صفحة التحويل (اختيار المستلمين) + قسم «القريبون منك». يُحمَّل بعد msgs.js */
/* ---------- التحويل إلى ---------- */
let FWQ = '', FWF = 'all';
fwd = function (id, i) { FW = { id, i, sel: new Set() }; FWQ = ''; FWF = 'all'; closeSh && closeSh(); go('fwdto'); };
const fwSaved = () => ({ id: 'saved', n: 'الرسائل المحفوظة', c: '#2f9bf0', l: '🔖', m: 'التحويل إلى هنا للحفظ', k: 'p', ic: 1 });
function fwItems() { const q = FWQ.trim(), all = [fwSaved(), ...C.filter(c => c.id != 'saved')]; return all.filter(c => (FWF == 'all' || c.k == FWF || c.id == 'saved' && FWF == 'p') && (!q || (c.n || '').includes(q))); }
function fwRows() {
  const L = fwItems();
  return L.map(c => `<button type="button" class="li fwr" onclick="fwSel('${c.id}')">${c.ic ? `<i class="av" style="--c:${c.c};width:52px;height:52px;font-size:24px">${c.l}</i>` : av(c.c, c.l || c.n || '؟', 52)}<div class="x"><b>${esc(c.n)}</b><small>${esc((c.m || '').replace(/<[^>]*>/g, ''))}</small></div><span class="fwc ${FW.sel.has(c.id) ? 'on' : ''}">${FW.sel.has(c.id) ? '✓' : ''}</span></button>`).join('') || '<div class="empty">لا توجد نتائج</div>';
}
function fwBar() { const n = FW.sel.size; return n ? `<button type="button" class="btn" onclick="fwSend()">إرسال (${n})</button>` : ''; }
function fwSel(id) { FW.sel.has(id) ? FW.sel.delete(id) : FW.sel.add(id); $('#fwl').innerHTML = fwRows(); $('#fwb').innerHTML = fwBar(); }
V.fwdto = function () {
  if (!FW) return V.chats();
  return `<div class="hd">${bk()}<h1 style="font-size:24px">تحويل إلى…</h1></div>
<div style="padding:0 14px 6px"><input class="in" id="fq" placeholder="البحث في المحادثات" value="${esc(FWQ)}" oninput="FWQ=this.value;$('#fwl').innerHTML=fwRows()" autocomplete="off"></div>
<div class="chips">${[['all', 'الكل'], ['p', 'شخصي'], ['g', 'مجموعات'], ['c', 'قنوات'], ['b', 'بوتات']].map(f => `<button type="button" class="chip ${FWF == f[0] ? 'on' : ''}" onclick="FWF='${f[0]}';route()">${f[1]}</button>`).join('')}</div>
<div class="body" id="fwl" style="padding-bottom:90px">${fwRows()}</div><div class="fwbar" id="fwb">${fwBar()}</div>`;
};
function fwSend() {
  const src = (M[FW.id] || [])[FW.i]; if (!src || !FW.sel.size) return back();
  const c0 = C.find(x => x.id == FW.id), me = ((S.fn || '') + ' ' + (S.ln || '')).trim() || S.name || '';
  const from = src.fw || (src.out ? me : (c0 ? c0.n : ''));
  const txt = (src.x || '').replace(/<[^>]*>/g, ''), ids = [...FW.sel];
  ids.forEach(t => {
    if (t == 'saved' && !C.find(x => x.id == 'saved')) { C.unshift({ id: 'saved', n: 'الرسائل المحفوظة', c: '#2f9bf0', l: '🔖', t: now(), m: '', k: 'p', s: 'رسائلك المحفوظة', u: 0 }); M.saved = []; }
    if (rmReal(t)) {
      if (src.im && /^data:image/.test(src.im) && src.im.length <= 240000) return rmPost(t, { x: '', img: src.im });
      if (txt) return rmPost(t, { x: '↪ ' + from + ':\n' + txt });
      return toast('هذا النوع غير متاح بعد في المحادثات الحقيقية');
    }
    const ct = C.find(x => x.id == t); if (!ct) return;
    const cp = { ...src, out: 1, fw: from, t: now(), ck: 1 }; delete cp.rx; delete cp.rp; delete cp.my; delete cp.data;
    M[t] = [...(M[t] || (ct.m ? [{ in: 1, x: ct.m.replace(/^[^:]+: /, ''), t: ct.t }] : [])).filter(x => !x.ty), cp]; ct.m = '↪ ' + (txt || 'وسائط'); ct.t = now();
  });
  const n = ids.length, one = ids[0]; FW = null;
  toast(S.lang == 'en' ? 'Forwarded' : 'تمت إعادة التوجيه إلى ' + n + (n > 2 ? ' محادثات' : n == 2 ? ' محادثتين' : ' محادثة'));
  if (n == 1) rep('chat/' + one); else back();
}

/* ---------- القريبون منك ---------- */
const NB = { on: false, people: [], loaded: 0, busy: 0, err: '' };
const nbKm = k => S.lang == 'en' ? (k < 1 ? 'Less than 1 km away' : '~' + k + ' km away') : (k < 1 ? 'قريب جداً · أقل من 1 كم' : 'يبعد نحو ' + k + ' كم');
function nbPos() {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no({ m: S.lang == 'en' ? 'Location is not supported on this device' : 'الموقع غير مدعوم على هذا الجهاز' });
    navigator.geolocation.getCurrentPosition(p => ok(p.coords), e => no({ m: e.code == 1 ? (S.lang == 'en' ? 'Allow location access to find people nearby' : 'اسمح بالوصول إلى الموقع للعثور على القريبين') : (S.lang == 'en' ? 'Could not get your location' : 'تعذّر تحديد موقعك') }), { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
  });
}
async function nbLoad() { NB.busy = 1; NB.loaded = 1; try { const j = await api('/me/nearby'); NB.on = j.on; NB.people = j.people || []; if (j.on) nbRefresh(true); } catch (e) { NB.err = e.m || ''; } NB.busy = 0; if (R == 'nearby') route(); }
async function nbRefresh(quiet) {
  NB.busy = 1; if (!quiet && R == 'nearby') route();
  try { const c = await nbPos(); const j = await api('/me/nearby', { b: { lat: c.latitude, lng: c.longitude } }); NB.on = j.on; NB.people = j.people || []; NB.err = ''; }
  catch (e) { NB.err = e.m || 'تعذّر التحديث'; if (!quiet) toast(NB.err); }
  NB.busy = 0; if (R == 'nearby') route();
}
async function nbOff() { try { await api('/me/nearby', { m: 'DELETE' }); NB.on = false; NB.people = []; toast(S.lang == 'en' ? 'You are no longer visible nearby' : 'تم إيقاف الظهور للقريبين'); route(); } catch (e) { er(e); } }
function nbOpen(id) {
  const p = NB.people.find(x => x.id == id); if (!p) return;
  sheet(`<div style="padding:8px 20px 18px;text-align:center">${av('#6c4df6', p.name || '؟', 84)}<h3 style="margin:10px 0 2px">${esc(p.name)}</h3><p class="note" style="margin-bottom:4px">@${esc(p.username)}</p><p class="note" style="margin-bottom:14px">📍 ${nbKm(p.km)}</p>
<button type="button" class="btn" style="margin-bottom:8px" onclick="nbChat('${p.id}')">${S.lang == 'en' ? 'Send message' : 'مراسلة'}</button>
<button type="button" class="btn" style="background:var(--sf);color:var(--tx)" onclick="closeSh();gfOpen('','${p.id}','${esc(p.name).replace(/'/g, '')}')">🎁 ${S.lang == 'en' ? 'Send a gift' : 'إرسال هدية'}</button></div>`);
}
function nbChat(id) { const p = NB.people.find(x => x.id == id); if (!p) return; closeSh(); rmChat('u_' + id, id, { name: p.name, username: p.username }); location.hash = '#/chat/u_' + id; }
V.nearby = function () {
  if (!NB.loaded && S.tk) nbLoad();
  const body = !NB.on ? `<div class="grp" style="padding:26px 20px;text-align:center"><div style="font-size:68px;line-height:1.1">📍</div><h3 style="margin:12px 0 6px;font-size:20px">اعثر على الأشخاص القريبين منك</h3>
<p class="note" style="margin-bottom:14px">يظهر لك مستخدمو همسة ضمن نحو 100 كم (مسافة محافظة كاملة)، الأقرب أولاً. عند التفعيل يُحفظ موقعك التقريبي بدقة نحو 1 كم فقط ويرى الآخرون المسافة التقريبية، لا موقعك الدقيق. لا يظهر لك أحد إلا إذا فعّل الميزة هو أيضاً، ويمكنك الإيقاف في أي وقت.</p>
<button type="button" class="btn" onclick="nbRefresh()" ${NB.busy ? 'disabled' : ''}>${NB.busy ? 'جارٍ تحديد الموقع…' : 'تفعيل الظهور'}</button>${NB.err ? `<p class="note" style="color:#e5484d;margin-top:10px">${esc(NB.err)}</p>` : ''}</div>`
    : `<div class="grp"><h3>الأقرب إليك${NB.people.length ? ' (' + NB.people.length + ')' : ''}</h3>${NB.people.map(p => `<button type="button" class="li" onclick="nbOpen('${p.id}')">${av('#6c4df6', p.name || '؟', 52)}<div class="x"><b>${esc(p.name)}</b><small>${nbKm(p.km)}</small></div><span class="note">@${esc(p.username)}</span></button>`).join('') || '<div class="empty" style="padding:26px 18px">لا يوجد أحد قريب منك الآن. سيظهر هنا كل من يفعّل الميزة ضمن محافظتك.</div>'}</div>
<div style="padding:8px 16px"><button type="button" class="btn" style="background:var(--sf);color:var(--tx);margin-bottom:8px" onclick="nbRefresh()" ${NB.busy ? 'disabled' : ''}>${NB.busy ? 'جارٍ التحديث…' : 'تحديث'}</button><button type="button" class="btn" style="background:var(--sf);color:#e5484d" onclick="nbOff()">إيقاف الظهور للقريبين</button></div>`;
  return `<div class="hd">${bk()}<h1 style="font-size:24px">القريبون منك</h1></div><div class="body">${body}</div>`;
};
/* مدخل القسم من صفحة جهات الاتصال */
const _nbC = V.contacts;
V.contacts = function () { const h = _nbC.apply(this, arguments); return h.replace('<div class="body" id="ctb">', `<div class="body" id="ctb"><div class="grp"><button type="button" class="row" onclick="go('nearby')"><span class="ic" style="background:#2f9bf0;color:#fff">📍</span><span class="x"><b>القريبون منك</b><small>اعثر على مستخدمين في محافظتك، الأقرب أولاً</small></span></button></div>`); };
route();
