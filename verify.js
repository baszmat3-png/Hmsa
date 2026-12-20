/* همسة: توثيق الحساب بالهوية (علامة زرقاء) */
const VB = '<svg viewBox="0 0 24 24" width="16" height="16" style="vertical-align:-3px;margin-inline-start:3px" aria-label="موثّق"><circle cx="12" cy="12" r="11" fill="#2f9bf0"/><path d="m7 12.5 3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const VF = { f: '', b: '' };
const _vfSettings = V.settings;
V.settings = function () {
  let h = _vfSettings.apply(this, arguments); const me = S.me || {}, st = me.vf ? 'موثّق' : me.vst == 'pending' ? 'قيد المراجعة' : 'ارفع هويتك للحصول على العلامة الزرقاء';
  h = h.replace(/(<div class="prof"[\s\S]*?<div class="x"><b>[\s\S]*?)<\/b>/, (m, a) => a + (me.vf ? VB : '') + '</b>');
  return h.replace(`<button class="row" onclick="go('s/look')"`, `<button class="row" onclick="go('s/vf')"><span class="ic" style="background:#2f9bf0;color:#fff">${I('shield')}</span><span class="x">توثيق الحساب<small>${st}</small></span></button><button class="row" onclick="go('s/look')"`);
};
function vfPick(k) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => {
    const f = i.files[0]; if (!f) return; const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      for (const [mx, q] of [[1400, .78], [1100, .7], [900, .6]]) {
        const z = Math.min(1, mx / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * z); c.height = Math.round(im.height * z);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', q);
        if (d.length <= 700000) { URL.revokeObjectURL(u); VF[k] = d; return route(); }
      }
      toast('الصورة كبيرة جداً');
    };
    im.onerror = () => toast('تعذّر قراءة الصورة'); im.src = u;
  };
  i.click();
}
async function vfSend() {
  if (!VF.f || !VF.b) return toast('ارفع وجهي الهوية');
  if (BUSY) return; BUSY = 1;
  try { await api('/me/verify', { b: { front: VF.f, back: VF.b } }); VF.f = VF.b = ''; S.me.vst = 'pending'; BUSY = 0; toast('تم إرسال الطلب للمراجعة'); route(); }
  catch (e) { BUSY = 0; er(e); }
}
let vfChk = 0;
XP.vf = function () {
  const me = S.me || {};
  if (!vfChk && S.tk) { vfChk = 1; api('/me').then(j => { const o = (S.me || {}).vst + (S.me || {}).vf; applyMe(j.user); if (R == 's/vf' && o != j.user.vst + j.user.vf) route(); }).catch(() => { }); setTimeout(() => vfChk = 0, 8000); }
  const box = (k, t) => `<button type="button" class="row" onclick="vfPick('${k}')" style="min-height:${VF[k] ? 150 : 56}px">${VF[k] ? `<img src="${VF[k]}" alt="" style="width:100%;max-height:150px;object-fit:contain;border-radius:10px">` : `<span class="x">${t}<small>اضغط لاختيار صورة واضحة</small></span>`}</button>`;
  let b;
  if (me.vf) b = `<div class="grp" style="text-align:center;padding:26px"><div style="font-size:54px">${VB.replace(/16/g, '54')}</div><h3 style="margin:12px 0 4px">حسابك موثّق</h3><p class="note">تظهر العلامة الزرقاء بجانب اسمك.</p></div>`;
  else if (me.vst == 'pending') b = `<div class="grp" style="text-align:center;padding:26px"><div style="font-size:48px">⏳</div><h3 style="margin:12px 0 4px">طلبك قيد المراجعة</h3><p class="note">سنُعلمك عند اتخاذ القرار.</p></div>`;
  else b = `${me.vst == 'rejected' ? `<div class="grp" style="padding:14px 18px;color:#ef4b5f">تعذّر توثيق طلبك السابق${me.vnote ? ': ' + esc(me.vnote) : ''}. يمكنك المحاولة مرة أخرى.</div>` : ''}
<div class="grp" style="padding:14px 18px"><p class="note" style="line-height:1.9;margin:0">ارفع صورة واضحة لوجهي الهوية الموحدة. يجب أن يطابق الاسم المكتوب فيها اسم حسابك (<b>${esc(me.name || '')}</b>). تُحفظ الصور في مكان خاص ولا يراها إلا فريق المراجعة.</p></div>
<div class="grp">${box('f', 'الوجه الأمامي للهوية')}${box('b', 'الوجه الخلفي للهوية')}</div><div style="padding:14px"><button type="button" class="btn" onclick="vfSend()">إرسال للمراجعة</button></div>`;
  return xPage('توثيق الحساب', b);
};
