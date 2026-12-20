/* همسة: جهات الاتصال (أذونات الهاتف) + إشعارات انضمام الأصدقاء — يُحمَّل بعد security.js */
/* الخصوصية: تُحوَّل الأرقام إلى بصمات SHA-256 على الجهاز، ويرسل التطبيق البصمات فقط. أسماء جهات الاتصال تبقى على الجهاز. */
const CX={m:[],loaded:false,busy:0,q:''};
const ctNat=raw=>{let d=String(raw||'').replace(/[^\d+]/g,'');if(d.startsWith('+'))d=d.slice(1);else if(d.startsWith('00'))d=d.slice(2);else if(d.startsWith('07'))d='964'+d.slice(1);else if(/^7\d{9}$/.test(d))d='964'+d;
 if(d.startsWith('9640'))d='964'+d.slice(4);return /^9647\d{9}$/.test(d)?d.slice(3):''};
const ctHash=async n=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hamsa-ph:'+n));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
const ctSupported=()=>!!window.HamsaNative||('contacts' in navigator&&'ContactsManager' in window);
window.__hnCb={};window.__hnResolve=(id,r)=>{const f=window.__hnCb[id];if(f){delete window.__hnCb[id];f(r)}};
const ctNativeRead=()=>new Promise((ok,no)=>{const id='c'+Date.now()+Math.random();window.__hnCb[id]=r=>r&&r.list?ok(r.list):no(r||{});HamsaNative.contacts(id)});
async function ctNativeBook(){const list=await ctNativeRead(),book=[],seen=new Set();for(const c of list){const nm=(c.n||'').trim()||'بدون اسم';for(const t of c.t||[]){const n=ctNat(t);if(!n)continue;const h=await ctHash(n);if(seen.has(h))continue;seen.add(h);book.push({n:nm,h,p:'+964 '+n.slice(0,3)+' '+n.slice(3,6)+' '+n.slice(6)})}}return book.slice(0,3000)}
let ctAutoAt=0;async function ctAuto(force){if(!window.HamsaNative||!S.tk||!S.cperm||!HamsaNative.hasContacts())return;if(!force&&Date.now()-ctAutoAt<6e5)return;ctAutoAt=Date.now();try{S.pb=await ctNativeBook();save();await ctSync()}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ctAuto()});setTimeout(()=>ctAuto(1),4000);
const ctBook=()=>S.pb||[];
const ctName=h=>{const e=ctBook().find(x=>x.h==h);return e?e.n:''};
const ctPhoto={};

async function ctPick(add){
 if(!ctSupported())return toast('متصفحك لا يدعم قراءة جهات الاتصال. استخدم Chrome على أندرويد أو أضف الأرقام يدوياً.');
 if(window.HamsaNative){try{CX.busy=1;route();S.pb=await ctNativeBook();S.cperm=1;save();await ctSync()}catch(e){CX.busy=0;route();return toast(e&&e.error=='denied'?'لم يُسمح بالوصول لجهات الاتصال. فعّله من إعدادات الهاتف ← التطبيقات ← همسة':'تعذّر قراءة جهات الاتصال')}return}
 try{const sel=await navigator.contacts.select(['name','tel'],{multiple:true});if(!sel.length)return;
  CX.busy=1;route();const book=add?[...ctBook()]:[];const seen=new Set(book.map(x=>x.h));
  for(const c of sel){const nm=((c.name||[])[0]||'').trim()||'بدون اسم';for(const t of (c.tel||[])){const n=ctNat(t);if(!n)continue;const h=await ctHash(n);if(seen.has(h))continue;seen.add(h);book.push({n:nm,h,p:'+964 '+n.slice(0,3)+' '+n.slice(3,6)+' '+n.slice(6)})}}
  S.pb=book.slice(0,1500);S.cperm=1;save();await ctSync();
 }catch(e){CX.busy=0;if(e&&e.name=='SecurityError')return toast('يجب الضغط على الزر مباشرة للسماح بالوصول');if(e&&e.name=='AbortError'||e&&e.name=='NotAllowedError')return route();er({m:'تعذّر قراءة جهات الاتصال'})}
}
async function ctAddManual(){const v=($('#cm')||{}).value||'',n=ctNat(v);if(!n)return toast('أدخل رقماً عراقياً صحيحاً مثل 7701234567');const h=await ctHash(n);const nm=(($('#cn')||{}).value||'').trim()||'بدون اسم';
 const book=ctBook().filter(x=>x.h!=h);book.push({n:nm,h,p:'+964 '+n.slice(0,3)+' '+n.slice(3,6)+' '+n.slice(6)});S.pb=book;S.cperm=1;save();CX.busy=1;route();await ctSync()}
async function ctSync(){try{const j=await api('/me/contacts',{b:{hashes:ctBook().map(x=>x.h)}});CX.m=j.matches;CX.loaded=true;S.cnt=j.matches.length;save()}catch(e){er(e)}CX.busy=0;route()}
async function ctLoad(){if(CX.busy||!S.tk)return;CX.busy=1;try{const j=await api('/me/contacts');CX.m=j.matches;CX.loaded=true}catch(e){CX.loaded=true}CX.busy=0;if(R=='contacts')route()}
async function ctForget(){dlg(`<h3>إيقاف مزامنة جهات الاتصال؟</h3><p class="note" style="padding:4px 0 8px">سنحذف قائمة جهات اتصالك من الخادم ومن هذا الجهاز.</p><div class="dbt"><button type="button" onclick="closeDlg()">إلغاء</button><button type="button" style="color:var(--red)" onclick="ctForget2()">إيقاف وحذف</button></div>`)}
async function ctForget2(){closeDlg();try{await api('/me/contacts',{m:'DELETE'})}catch(e){}S.pb=[];S.cperm=0;CX.m=[];save();route();toast('تم حذف جهات الاتصال')}
async function ctPhotoLoad(id){if(id in ctPhoto)return;ctPhoto[id]='';try{const j=await api('/me/contacts/photo?id='+encodeURIComponent(id));ctPhoto[id]=j.photo||'';if(ctPhoto[id]&&R=='contacts'){document.querySelectorAll(`[data-ph="${id}"]`).forEach(e=>e.innerHTML=`<img class="av" src="${ctPhoto[id]}" alt="" style="width:52px;height:52px;object-fit:cover">`)}}catch(e){}}
const ctAv=(m,nm)=>{const ph=ctPhoto[m.id];if(m.hp&&ph===undefined)setTimeout(()=>ctPhotoLoad(m.id),0);return `<span data-ph="${m.id}">${ph?`<img class="av" src="${ph}" alt="" style="width:52px;height:52px;object-fit:cover">`:av('#6c4df6',nm||'؟',52)}</span>`};

V.contacts=()=>{if(!CX.loaded&&!CX.busy&&S.tk)ctLoad();
 const q=(CX.q||'').trim(),has=S.cperm&&ctBook().length,reg=CX.m.map(m=>({...m,nm:ctName(m.h)||m.name})),regH=new Set(CX.m.map(m=>m.h)),rest=ctBook().filter(x=>!regH.has(x.h));
 const f=a=>q?a.filter(x=>((x.nm||x.n||'')+(x.username||'')+(x.p||'')).includes(q)):a;
 const joins=(S.nf||[]).filter(n=>!n.seen);
 return `<div class="hd"><h1 style="font-size:28px">جهات الاتصال</h1>${has?`<button class="ib" onclick="ctMenu()" aria-label="خيارات">⋮</button>`:''}</div><div class="body" id="ctb">
 ${CX.busy?'<div class="empty">جارٍ المزامنة…</div>':''}
 ${joins.length?`<div class="grp"><h3>انضموا حديثاً</h3>${joins.map(n=>`<div class="row"><span class="ic" style="background:#22b455;color:#fff">${I('user',20)}</span><span class="x"><b>${esc(ctName(n.h)||n.name)}</b><small>انضم إلى همسة</small></span><button type="button" class="kb" style="font-size:14px;width:auto;padding:0 8px;color:var(--p)" onclick="nfRead('${n.id}')">تم</button></div>`).join('')}</div>`:''}
 ${has?`<input class="in" id="cq" placeholder="بحث في جهات الاتصال" value="${esc(q)}" oninput="CX.q=this.value;ctFilterDraw()" style="margin:10px 14px;width:calc(100% - 28px)">`:''}
 ${has?'':`<div class="grp" style="padding:22px 18px;text-align:center"><div style="font-size:64px;line-height:1.1">📇</div><h3 style="margin:10px 0 6px;font-size:19px">اعثر على أصدقائك</h3><p class="note" style="margin-bottom:14px">اسمح لهمسة بالوصول إلى جهات اتصال هاتفك لنُظهر لك من هم على التطبيق، ونُعلمك عندما ينضم أحدهم.</p><button type="button" class="btn" onclick="ctPick(0)">السماح بالوصول لجهات الاتصال</button><p class="note" style="margin-top:12px;font-size:13px">يتم تحويل الأرقام إلى بصمات مشفّرة على جهازك قبل الإرسال، وتبقى أسماء جهات اتصالك على جهازك.${ctSupported()?'':' <b>هذا المتصفح لا يدعم قراءة الجهات تلقائياً، يمكنك إضافة الأرقام يدوياً أدناه.</b>'}</p></div>
 <div class="grp"><h3>إضافة رقم يدوياً</h3><div style="padding:8px 14px"><input class="in" id="cn" placeholder="الاسم" style="margin-bottom:8px"><input class="in" id="cm" inputmode="tel" dir="ltr" placeholder="07XX XXX XXXX" style="margin-bottom:8px"><button type="button" class="btn s" onclick="ctAddManual()">إضافة والبحث</button></div></div>`}
 ${has?`<div id="ctl">${ctList(f(reg),f(rest))}</div>`:''}
 </div>${tabs('contacts')}`};
function ctList(reg,rest){return `<div class="grp"><button type="button" class="row" onclick="go('inv')"><span class="ic" style="background:#2f9bf0;color:#fff">${I('user',20)}</span><span class="x"><b>دعوة الأصدقاء</b><small>${ctRest().length} من جهات اتصالك ليسوا على همسة</small></span></button></div><div class="grp"><h3>جهات اتصالك على همسة (${reg.length})</h3>${reg.map(m=>`<button type="button" class="row" onclick="ctOpen('${m.id}')">${ctAv(m,m.nm)}<span class="x"><b>${esc(m.nm)}</b><small>@${esc(m.username)}${m.nm!=m.name?' · '+esc(m.name):''}</small></span></button>`).join('')||'<div class="empty">لا أحد من جهات اتصالك على همسة بعد</div>'}</div>
`}
function ctFilterDraw(){const q=(CX.q||'').trim(),reg=CX.m.map(m=>({...m,nm:ctName(m.h)||m.name})),regH=new Set(CX.m.map(m=>m.h)),rest=ctBook().filter(x=>!regH.has(x.h)),f=a=>q?a.filter(x=>((x.nm||x.n||'')+(x.username||'')+(x.p||'')).includes(q)):a;const o=$('#ctl');o&&(o.innerHTML=ctList(f(reg),f(rest)))}
function ctMenu(){sheet(`<div class="cl"><button type="button" onclick="closeSh();ctPick(1)">إضافة جهات من الهاتف</button><button type="button" onclick="closeSh();ctPick(0)">استبدال القائمة بجهات جديدة</button><button type="button" onclick="closeSh();CX.busy=1;route();ctSync()">تحديث</button><button type="button" style="color:var(--red)" onclick="closeSh();ctForget()">إيقاف المزامنة وحذف الجهات</button></div>`)}
function ctOpen(id){const m=CX.m.find(x=>x.id==id);if(!m)return;const nm=ctName(m.h)||m.name;sheet(`<div style="padding:8px 20px 18px;text-align:center">${ctAv(m,nm).replace(/52/g,'84')}<h3 style="margin:10px 0 2px">${esc(nm)}</h3><p class="note">@${esc(m.username)}</p><p class="note" style="margin:10px 0">على همسة. ستتوفر المراسلة المباشرة مع المستخدمين الحقيقيين قريباً.</p><button type="button" class="btn" style="margin-bottom:8px" onclick="closeSh();gfOpen('','${m.id}','${esc(nm).replace(/'/g,'')}')">🎁 إرسال هدية</button><button type="button" class="btn" style="background:var(--sf);color:var(--tx)" onclick="closeSh()">حسناً</button></div>`)}
function ctInvite(h){const e=ctBook().find(x=>x.h==h);const t='انضم إليّ على همسة، تطبيق المحادثات: '+location.origin;if(navigator.share)navigator.share({title:'همسة',text:t}).catch(()=>{});else{try{navigator.clipboard.writeText(t)}catch(x){}toast('نُسخ رابط الدعوة')}}

/* ---- إشعارات الانضمام ---- */
async function nfPoll(first){if(!S.tk||!LS.get('hamsa_in'))return;try{const j=await api('/me/notifs'),old=new Set((S.nf||[]).map(n=>n.id));S.nf=j.notifs;save();
 const fresh=j.notifs.filter(n=>!n.seen&&!old.has(n.id));
 if(fresh.length){fresh.forEach(n=>{if(n.type=='gift'){toast(n.emoji+' '+n.name+' '+(S.lang=='en'?'sent you ':'أرسل لك ')+(S.lang=='en'&&n.giftEn?n.giftEn:n.gift));return}const nm=ctName(n.h)||n.name;toast('🎉 انضم '+nm+' إلى همسة');nfOS(nm)});CX.loaded=false;if(R=='contacts'||R=='chats')route()}
 else if(first&&R=='chats')route();if(R=='contacts'&&CX.loaded===false)ctLoad()}catch(e){}}
function nfOS(nm){try{if(window.HamsaNative&&document.hidden){HamsaNative.notify('انضم '+nm+' إلى همسة','أحد جهات اتصالك صار على همسة','join');return}if(window.Notification&&Notification.permission=='granted'&&document.hidden&&navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>r.showNotification('انضم '+nm+' إلى همسة',{body:'أحد جهات اتصالك صار على همسة',icon:'/icons/icon-192.png',badge:'/icons/favicon-32.png',tag:'join'}))}catch(e){}}
async function nfRead(id){try{await api('/me/notifs/read',{b:id?{id}:{all:true}});(S.nf||[]).forEach(n=>{if(!id||n.id==id)n.seen=true});save();route()}catch(e){er(e)}}
/* شريط انضمام الأصدقاء أعلى قائمة المحادثات */
function nfTime(at){const d=new Date(at),n=new Date();if(d.toDateString()==n.toDateString())return d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});const y=new Date(n-864e5);if(d.toDateString()==y.toDateString())return 'أمس';return d.getDate()+' '+['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][d.getMonth()]}
function nfChats(){for(let i=C.length-1;i>=0;i--)if(C[i].jn)C.splice(i,1);(S.nf||[]).filter(n=>n.type=='join'||n.type=='gift').slice(0,10).reverse().forEach(n=>{const id='j_'+n.id,nm=ctName(n.h)||n.name,t=nfTime(n.at),x=n.type=='gift'?'<span style="color:#3aa0ff">'+n.emoji+' '+esc(nm)+' '+(S.lang=='en'?'sent you a gift: ':'أرسل لك هدية: ')+esc(S.lang=='en'&&n.giftEn?n.giftEn:n.gift)+' · ⭐ '+n.stars+'</span>':'<span style="color:#3aa0ff">انضم '+esc(nm)+' إلى همسة!</span>';C.unshift({id,jn:1,n:nm,c:'#22b455',t,m:x,u:n.seen?0:1,k:'p',s:'انضم حديثاً إلى همسة'});M[id]=[{in:1,x:(n.type=='gift'?'':'🎉 ')+x,t}]})}
const _rtc=route;route=function(){try{nfChats();if(/^chat\/j_/.test(R)){const id=R.slice(7).replace(/^j_/,''),n=(S.nf||[]).find(z=>z.id==id);if(n&&!n.seen){n.seen=true;save();api('/me/notifs/read',{b:{id}}).catch(()=>{});nfChats()}}}catch(e){}_rtc()};
setTimeout(()=>nfPoll(1),1500);setInterval(()=>nfPoll(0),45000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)nfPoll(0)});

/* صفحة دعوة الأصدقاء: جهات الاتصال غير المسجلة */
const ctRest=()=>{const H=new Set(CX.m.map(m=>m.h));return ctBook().filter(x=>!H.has(x.h))};
const ctInvRows=q=>ctRest().filter(x=>!q||((x.n||'')+(x.p||'')).includes(q)).slice(0,300).map(x=>`<div class="row">${av('#8a8fa3',x.n,46)}<span class="x"><b>${esc(x.n)}</b><small dir="ltr" style="text-align:start">${esc(x.p)}</small></span><button type="button" class="kb" style="font-size:14px;width:auto;padding:0 10px;color:var(--p);font-weight:700" onclick="ctInvite('${x.h}')">دعوة</button></div>`).join('')||'<div class="empty">لا توجد جهات اتصال</div>';
V.inv=()=>`<div class="hd">${bk()}<h1 style="font-size:22px">دعوة الأصدقاء</h1></div><div class="body"><div class="grp"><button type="button" class="row" onclick="ctInvite('')"><span class="ic" style="background:#2f9bf0;color:#fff">${I('user',20)}</span><span class="x"><b>مشاركة رابط همسة</b></span></button></div><input class="in" placeholder="بحث" oninput="CX.iq=this.value;$('#ivl').innerHTML=ctInvRows(this.value.trim())" style="margin:10px 14px;width:calc(100% - 28px)"><div class="grp" id="ivl">${ctInvRows('')}</div></div>`;
