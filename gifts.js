/* همسة: الهدايا بالنجوم — يُحمَّل بعد chat.js */
let GF = { list: [], stars: 0, sel: '', to: '', toName: '', chat: '', busy: 0 };
const gfName = g => (S.lang == 'en' && g.nameEn) ? g.nameEn : g.name;
async function gfOpen(chat, to, toName) {
  GF.chat = chat || ''; GF.to = to || ''; GF.sel = '';
  const c = chat ? C.find(x => x.id == chat) : null; GF.toName = toName || (c ? c.n : '');
  try { const j = await api('/gifts'); GF.list = j.gifts; GF.stars = j.stars; } catch (e) { return er(e); }
  gfDraw(1);
}
function gfDraw(first) {
  const g = GF.list.find(x => x.id == GF.sel), who = GF.toName ? `<p class="note" style="text-align:center;margin:0 0 6px">إلى <b>${esc(GF.toName)}</b></p>` : '';
  const h = `<div class="gfw"><div class="gfh"><b>الهدايا</b><span class="gfb">⭐ <b>${GF.stars}</b></span></div>${who}
<div class="gfg">${GF.list.map(x => `<button type="button" class="gfi ${GF.sel == x.id ? 'on' : ''} ${x.price > GF.stars ? 'lo' : ''}" onclick="GF.sel='${x.id}';gfDraw()"><span class="gfe">${x.emoji}</span><small>${esc(gfName(x))}</small><i>⭐ ${x.price}</i></button>`).join('') || '<div class="empty">لا توجد هدايا متاحة حالياً</div>'}</div>
<button type="button" class="btn" ${g && GF.toName ? '' : 'disabled'} onclick="gfSend()">${g ? (GF.toName ? 'إرسال الهدية · ⭐ ' + g.price : 'اختر محادثة لإرسال الهدية') : 'اختر هدية'}</button>
<p class="note" style="text-align:center;margin:10px 0 0">لشحن رصيد النجوم تواصل مع إدارة همسة.</p></div>`;
  if (first || !$('#sh .gfw')) sheet(h); else $('#sh .gfw').outerHTML = h;
}
async function gfSend() {
  if (GF.busy) return; const g = GF.list.find(x => x.id == GF.sel); if (!g) return;
  if (g.price > GF.stars) return toast('رصيد النجوم غير كافٍ');
  GF.busy = 1;
  try {
    const j = await api('/me/gifts/send', { b: { gift: g.id, to: GF.to, toName: GF.toName } }); GF.stars = j.stars; closeSh();
    if (GF.chat) push(GF.chat, { out: 1, x: `<span style="display:block;text-align:center;font-size:54px;line-height:1.2">${g.emoji}</span><span style="display:block;text-align:center">${S.lang == 'en' ? 'You sent a gift' : 'أرسلت هدية'}: <b>${esc(gfName(g))}</b> · ⭐ ${g.price}</span>`, t: now(), ck: 1 });
    toast(g.emoji + ' ' + (S.lang == 'en' ? 'Gift sent' : 'تم إرسال الهدية'));
  } catch (e) { er(e); }
  GF.busy = 0;
}
/* زر الهدية في قائمة المرفقات */
const _gfAttach = attach;
attach = function (id) { _gfAttach(id); const gr = document.querySelector('#sh .gr'); if (gr) gr.insertAdjacentHTML('beforeend', `<button type="button" onclick="closeSh();gfOpen('${id}')"><span style="background:#f5a62322">🎁</span>هدية</button>`); };
route();
