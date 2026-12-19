/* همسة: الأمان المرتبط بالخادم (تحقق بخطوتين، خصوصية، محظورون، أجهزة، مفاتيح مرور، بريد) — يُحمَّل بعد settings.js */
const SPG={};
Object.assign(ic,{sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',img:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'});
const PFx=(k,d)=>{const p=(S.me&&S.me.prefs)||{};return p[k]===undefined?d:p[k]};
async function setP(patch,keep){try{const j=await api('/me/prefs',{m:'PATCH',b:patch});applyMe(j.user);if(!keep)route();return true}catch(e){er(e);return false}}
const hd2=(t,x='')=>`<div class="hd">${bk()}<h1 style="font-size:22px">${t}</h1>${x}</div>`;
function closeDlg(){const o=$('#dl');o&&o.remove()}
function dlg(h){closeDlg();const d=document.createElement('div');d.id='dl';d.className='dlg';d.onclick=e=>{if(e.target==d)closeDlg()};d.innerHTML=`<div class="dbox">${h}</div>`;$('#app').appendChild(d);const i=d.querySelector('input');i&&setTimeout(()=>i.focus(),50)}
const sha256=async t=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
const rlist=(items,cur,fn)=>`<div class="grp">${items.map(([v,l,sub])=>`<button type="button" class="row" onclick="${fn}('${v}')"><span class="rdo ${String(cur)==String(v)?'on':''}"></span><span class="x">${l}${sub?`<small>${sub}</small>`:''}</span></button>`).join('')}</div>`;
const fmtB=b=>b>=1073741824?(b/1073741824).toFixed(2)+' GB':b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
const donut=(parts,big,unit)=>{const t=parts.reduce((a,p)=>a+p.v,0)||1;let a=-Math.PI/2;const R=78,r=48,cx=100,cy=100,seg=parts.filter(p=>p.v>0).map(p=>{const f=p.v/t,b=a+f*2*Math.PI-(f<1?.035:0),A=a+(f<1?.035:0),la=f>.5?1:0,pt=(rad,ang)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)].map(n=>n.toFixed(1)).join(' ');const d=`M${pt(R,A)}A${R} ${R} 0 ${la} 1 ${pt(R,b)}L${pt(r,b)}A${r} ${r} 0 ${la} 0 ${pt(r,A)}Z`;a+=f*2*Math.PI;return `<path d="${d}" fill="${p.c}"/>${f>.045?`<text x="${(cx+(R+r)/2*Math.cos(a-f*Math.PI)).toFixed(1)}" y="${(cy+(R+r)/2*Math.sin(a-f*Math.PI)+4).toFixed(1)}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">${Math.round(f*100)}%</text>`:''}`}).join('');return `<svg viewBox="0 0 200 200" class="dn">${seg}<text x="100" y="104" text-anchor="middle" font-size="26" font-weight="700" fill="currentColor">${big}</text><text x="100" y="124" text-anchor="middle" font-size="12" fill="var(--mu)">${unit}</text></svg>`};

/* ============ الخصوصية والأمان ============ */
const PV=[['ph','رقم الهاتف','من يمكنه رؤية رقم هاتفي؟','لن يتمكن المستخدمون الذين لا يملكون رقمك في جهات اتصالهم من رؤيته إذا اخترت «لا أحد».'],
['ls','آخر ظهور و«متصل»','من يمكنهم رؤية آخر ظهور لي؟','إذا لم تشارك آخر ظهور لك فلن يكون بإمكانك رؤية آخر ظهور الآخرين. سيُعرض بدلاً من ذلك آخر ظهور تقريبي (كان قريباً، خلال أسبوع، خلال شهر).'],
['pp','صور الملف الشخصي','من يمكنهم رؤية صور ملفّي الشخصي؟','بإمكانك تخصيص من يمكنهم رؤية صورتك الشخصية بدقة متناهية.'],
['fw','الرسائل المحوَّلة','من يمكنه إضافة رابط حسابي عند تحويل رسائلي؟','عند تحويل رسائلك لن يظهر رابط حسابك إلا لمن تسمح لهم.'],
['cl','المكالمات','من يمكنه الاتصال بي؟','يمكنك تحديد من يستطيع الاتصال بك صوتياً أو مرئياً.'],
['vm','الرسائل الصوتية','من يمكنه إرسال رسائل صوتية إليّ؟','يمكنك منع المستخدمين غير المعروفين من إرسال رسائل صوتية إليك.'],
['msg','الرسائل','من يمكنه مراسلتي؟','عند اختيار «جهات اتصالي» لن يتمكن الغرباء من بدء محادثة معك.'],
['bd','يوم الميلاد','من يمكنه رؤية يوم ميلادي؟','سيظهر يوم ميلادك لمن تسمح لهم فقط.'],
['gift','الهدايا','من يمكنه إرسال الهدايا إليّ؟','تحكّم في من يستطيع إهداءك ملصقات وهدايا.'],
['bio','النبذة','من يمكنه رؤية نبذتي؟','النبذة تظهر أسفل اسمك في الملف الشخصي.'],
['add','الإضافة','من يمكنه إضافتي إلى المجموعات والقنوات؟','يمكنك تحديد المستخدمين المسموح لهم بإضافتك إلى المجموعات والقنوات.']];
const DEFV={ph:'none',cl:'none',vm:'all'};
const pvLbl=k=>{const v=PFx(k,DEFV[k]||'all'),ex=(PFx('ex_'+k,[])||[]).length;return ({all:'الجميع',contacts:'جهات اتصالي',none:'لا أحد'})[v]+(ex?` (−${ex})`:'')};
const pwCount=()=>(typeof SESS!='undefined'&&SESS?SESS.length:0)||1;
SPG.priv=()=>{if(typeof SESS!='undefined'&&SESS==null)loadSess();const tfa=S.me&&S.me.tfa,pk=S.me&&S.me.passkey,em=S.me&&S.me.email,bl=(PFx('blocked',[])||[]).length;
const rw=(i,t,v,h)=>`<button type="button" class="row" onclick="${h}"><span class="ic">${I(i,20)}</span><span class="x">${t}</span><span class="v">${v}</span><span class="ch">${I('cl',20)}</span></button>`;
const sd=PFx('selfdestruct',24);
return hd2('الخصوصية والأمان')+`<div class="body" id="set"><div class="grp"><h3>الأمان</h3>${rw('shield','التحقق بخطوتين',tfa?'مفعّل':'معطّل',"go('s/p2fa')")}${rw('timer','الحذف التلقائي للرسائل',xAdLabel(S.ad||0),"go('s/autodel')")}${rw('lock','رمز القفل',S.lock?'مفعّل':'معطّلة',"go('s/lock')")}${rw('key','مفاتيح المرور',pk?'مفعّل':'معطّلة',"passkeySheet()")}${rw('mail','بريد تسجيل الدخول',em?esc(maskMail(em)):'—',"emailDlg()")}${rw('hand','المستخدمون المحظورون',bl,"go('s/blocked')")}${rw('mon','الأجهزة',pwCount(),"go('s/devices')")}</div>
<div class="grp"><h3>الخصوصية</h3>${PV.map(p=>`<button type="button" class="row" onclick="go('s/pv-${p[0]}')"><span class="x">${p[1]}</span><span class="v">${pvLbl(p[0])}</span><span class="ch">${I('cl',20)}</span></button>`).join('')}</div><p class="note">يمكنك تحديد المستخدمين المسموح لهم بإضافتك إلى المجموعات والقنوات.</p>
<div class="grp"><h3>أرشفة وكتم</h3><div class="row" onclick="tgl(this,'p0',false)" role="switch"><span class="x">أرشفة وكتم تلقائي</span><span class="sw ${S.sw.p0?'on':''}"></span></div></div><p class="note">أرشفة وكتم تلقائي للمحادثات والمجموعات والقنوات الجديدة من غير جهات الاتصال.</p>
<div class="grp"><h3>حذف حسابي</h3><button type="button" class="row" onclick="sdSheet()"><span class="x">إن تغيّبت لمدة</span><span class="v">${sd} شهراً</span><span class="ch">${I('cl',20)}</span></button></div><p class="note">إذا لم تستخدم حسابك لمرة واحدة على الأقل خلال هذه المدة فسيُحذف الحساب مع جميع رسائله وجهات اتصاله.</p></div>`};
const maskMail=e=>{const [a,b]=e.split('@');return a.slice(0,2)+'•••'+a.slice(-1)+'@'+b};
function sdSheet(){dlg(`<h3>التدمير الذاتي إن كان غير نشط لمدة…</h3>${rlist([[1,'شهر واحد'],[3,'3 أشهر'],[6,'6 أشهر'],[12,'12 شهراً'],[18,'18 شهراً'],[24,'24 شهراً']],PFx('selfdestruct',24),'sdSet').replace('class="grp"','class="grp dl"')}<div class="dbt"><button type="button" onclick="closeDlg()">إلغاء</button></div>`)}
const sdSet=async v=>{closeDlg();await setP({selfdestruct:+v})};
/* صفحة خيار خصوصية واحد */
PV.forEach(p=>{SPG['pv-'+p[0]]=()=>{const k=p[0],cur=PFx(k,DEFV[k]||'all'),ex=PFx('ex_'+k,[])||[];
return hd2(p[1])+`<div class="body" id="set"><div class="grp"><h3>${p[2]}</h3>${[['all','الجميع'],['contacts','جهات اتصالي'],['none','لا أحد']].map(x=>`<button type="button" class="row" onclick="pvSet('${k}','${x[0]}')"><span class="rdo ${cur==x[0]?'on':''}"></span><span class="x">${x[1]}</span></button>`).join('')}</div><p class="note">${p[3]}</p>
<div class="grp"><h3>إضافة استثناءات</h3><button type="button" class="row" onclick="pvEx('${k}')"><span class="x">عدم المشاركة مع</span><span class="v" style="color:var(--p)">${ex.length?ex.length+' مستخدمين':'إضافة مستخدمين'}</span></button></div><p class="note">يمكنك إضافة مستخدمين لن تنطبق عليهم هذه القيمة، وتتجاوز الاستثناءات القيمة المختارة أعلاه.</p></div>`}});
const pvSet=(k,v)=>setP({[k]:v});
function pvEx(k){const ex=PFx('ex_'+k,[])||[];sheet(`<div style="padding:4px 18px 8px;font-weight:700">استثناءات</div><div class="cl">${C.filter(c=>c.k=='p'||c.k=='b').map(c=>`<button type="button" onclick="pvExT('${k}','${c.id}')">${av(c.c,c.l||c.n,40)}<span style="flex:1">${c.n}</span><span>${ex.includes(c.id)?'✅':'⬜'}</span></button>`).join('')}</div><div style="padding:8px 16px"><button type="button" class="btn" onclick="closeSh();route()">تم</button></div>`)}
async function pvExT(k,id){const ex=[...(PFx('ex_'+k,[])||[])],i=ex.indexOf(id);i<0?ex.push(id):ex.splice(i,1);if(await setP({['ex_'+k]:ex},1))pvEx(k)}

/* ---- مفتاح المرور (WebAuthn) ---- */
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function passkeySheet(){const on=S.me&&S.me.passkey;sheet(`<div style="padding:10px 20px 14px"><div style="font-size:72px;text-align:center">🔑</div><h3 style="text-align:center;margin:8px 0">حماية حسابك</h3><p class="note" style="text-align:center">قم بتسجيل الدخول بأمان والحفاظ على حسابك آمناً.</p>
${[['key','إنشاء مفتاح مرور','أنشئ مفتاح مرور لتسجيل الدخول بسهولة وأمان.'],['user','تسجيل الدخول باستخدام التعرف على الوجه','استخدم وجهك أو بصمة إصبعك أو رمز قفل الشاشة لتسجيل الدخول.'],['lock','تخزين مفتاح المرور بأمان','يُخزَّن مفتاح المرور الخاص بك في خدمة السحابة التي تختارها.']].map(x=>`<div class="row" style="padding:10px 0"><span class="ic">${I(x[0],20)}</span><span class="x" style="font-size:15px"><b>${x[1]}</b><small>${x[2]}</small></span></div>`).join('')}
<button type="button" class="btn" style="margin-top:10px" onclick="${on?'passkeyDel()':'passkeyNew()'}">${on?'حذف مفتاح المرور':'إنشاء مفتاح مرور'}</button></div>`)}
async function passkeyNew(){closeSh();if(!window.PublicKeyCredential||!navigator.credentials)return toast('هذا المتصفح لا يدعم مفاتيح المرور');
try{const ch=crypto.getRandomValues(new Uint8Array(32)),uid=new TextEncoder().encode((S.me&&S.me.id)||'u');
const c=await navigator.credentials.create({publicKey:{challenge:ch,rp:{name:'همسة',id:location.hostname},user:{id:uid,name:S.un||'user',displayName:(S.fn+' '+S.ln).trim()||'مستخدم'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{residentKey:'preferred',userVerification:'preferred'},timeout:60000}});
{const j=await api('/me/passkey',{b:{id:b64u(c.rawId)}});applyMe(j.user);toast('تم إنشاء مفتاح المرور');route()}}catch(e){if(e&&e.name=='NotAllowedError')toast('تم إلغاء العملية');else er(e&&e.m?e:{m:'تعذّر إنشاء مفتاح المرور على هذا الجهاز'})}}
async function passkeyDel(){closeSh();try{const j=await api('/me/passkey',{b:{id:null}});applyMe(j.user);toast('تم حذف مفتاح المرور');route()}catch(e){er(e)}}

/* ---- بريد تسجيل الدخول ---- */
function emailDlg(){const em=S.me&&S.me.email;if(em)return dlg(`<h3 dir="ltr" style="text-align:start">${esc(maskMail(em))}</h3><p class="note" style="padding:4px 0 8px">سيتم استخدام عنوان البريد الإلكتروني هذا في كل مرة يتم فيها تسجيل الدخول إلى حسابك من جهاز جديد.</p><div class="dbt"><button type="button" onclick="closeDlg()">إلغاء</button><button type="button" onclick="emailNew()">تغيير البريد</button></div>`);emailNew()}
function emailNew(){const tf=S.me&&S.me.tfa;dlg(`<h3>بريد تسجيل الدخول</h3><input id="em" class="in" type="email" dir="ltr" inputmode="email" autocomplete="off" placeholder="name@example.com" style="margin-bottom:8px">${tf?'<input id="ep2" class="in" type="password" autocomplete="off" placeholder="كلمة مرور التحقق بخطوتين">':''}<div class="dbt"><button type="button" onclick="closeDlg()">إلغاء</button><button type="button" onclick="emailSave()">حفظ</button></div>`)}
async function emailSave(){const e=($('#em').value||'').trim(),p=$('#ep2')?$('#ep2').value:undefined;try{const j=await api('/me/email',{b:{email:e,password:p}});applyMe(j.user);closeDlg();toast('تم حفظ البريد');route()}catch(x){er(x)}}

/* ---- التحقق بخطوتين ---- */
let PW=null;
function pwScreen(title,desc,label,okFn,bf){PW={okFn};return `<div class="hd">${bf||bk()}</div><div class="body pcw"><div style="font-size:84px;text-align:center">🔐</div><h2 style="text-align:center;font-size:21px;margin:14px 0 6px">${title}</h2><p class="note" style="text-align:center;padding:0 28px">${desc}</p><div style="padding:18px 24px"><div class="flt"><label>${label}</label><input id="pw" type="password" autocomplete="new-password" maxlength="64" placeholder="4–64" onkeydown="if(event.key=='Enter')PW.okFn()"></div></div><button type="button" class="fabg" onclick="PW.okFn()" aria-label="متابعة">${I('cl',26).replace('<svg','<svg style="transform:scaleX(-1)"')}</button></div>`}
let P2=null;
SPG.p2fa=()=>{const on=S.me&&S.me.tfa;if(P2&&P2.step=='new1')return pwScreen('كلمة مرور جديدة','اختر كلمة مرور إضافية تحمي حسابك عند الدخول من جهاز جديد.','يرجى إدخال كلمة المرور',()=>{const v=$('#pw').value;if(v.length<4)return toast('4 أحرف على الأقل');P2.pw=v;P2.step='new2';route()});
if(P2&&P2.step=='new2')return pwScreen('أكّد كلمة المرور','أعد إدخال كلمة المرور نفسها.','أعد إدخال كلمة المرور',async()=>{if($('#pw').value!==P2.pw)return toast('كلمتا المرور غير متطابقتين');try{const j=await api('/me/2fa',{b:{password:P2.pw,current:P2.cur}});applyMe(j.user);P2=null;toast('تم تفعيل التحقق بخطوتين');route()}catch(e){er(e)}});
if(P2&&P2.step=='cur')return pwScreen('كلمة مرورك','أدخل كلمة المرور الحالية للمتابعة.','يرجى إدخال كلمة المرور',()=>{const v=$('#pw').value;if(!v)return toast('أدخل كلمة المرور');P2.cur=v;if(P2.then=='off')return p2off(v);P2.step='new1';route()});
if(!on)return hd2('التحقق بخطوتين')+`<div class="body" id="set"><div class="big" style="background:var(--bg);padding:14px 24px"><div style="font-size:84px">🔐</div><p class="note" style="text-align:center;font-size:15px">أضف كلمة مرور إضافية تُطلب عند تسجيل الدخول من جهاز جديد، فيبقى حسابك محمياً حتى لو وصل أحدهم إلى رمز التحقق.</p></div><div style="padding:12px 18px"><button type="button" class="btn" onclick="P2={step:'new1'};route()">تعيين كلمة مرور إضافية</button></div></div>`;
return hd2('التحقق بخطوتين')+`<div class="body" id="set"><div class="grp"><button type="button" class="row" onclick="P2={step:'cur',then:'chg'};route()"><span class="x">تغيير كلمة المرور</span></button><button type="button" class="row" onclick="P2={step:'cur',then:'off'};route()"><span class="x">تعطيل كلمة المرور</span></button><button type="button" class="row" onclick="emailDlg()"><span class="x">تغيير بريد الاسترداد</span></button></div><p class="note">لقد قمت بتفعيل التحقق بخطوتين. لتسجيل الدخول إلى حسابك هذا من أجهزة جديدةٍ ستحتاج إلى كلمة المرور التي قمت بتعيينها.</p></div>`};
async function p2off(v){try{const j=await api('/me/2fa/disable',{b:{password:v}});applyMe(j.user);P2=null;toast('تم تعطيل كلمة المرور');route()}catch(e){P2={step:'cur',then:'off'};er(e);route()}}
/* شاشة كلمة المرور عند تسجيل الدخول */
V.twofa=()=>pwScreen('كلمة مرورك','حسابك محمي بكلمة مرور إضافية.','يرجى إدخال كلمة المرور',async()=>{const v=$('#pw').value;if(!v||!window.TF)return toast('أدخل كلمة المرور');try{const j=await api('/otp/2fa',{b:{tmp:TF.tmp,password:v}});TF=null;S.tk=j.token;applyMe(j.user);ST=[];if(j.user.profileDone){LS.set('hamsa_in','1');rep('chats')}else rep('verified')}catch(e){er(e);if(e.s==401&&/المهلة/.test(e.m))rep('login')}},`<button class="ib" onclick="rep('login')">${I('cr',26)}</button>`);

/* ============ المستخدمون المحظورون ============ */
SPG.blocked=()=>{const bl=PFx('blocked',[])||[],L=bl.map(id=>C.find(c=>c.id==id)).filter(Boolean);
return hd2('المستخدمون المحظورون')+`<div class="body" id="set"><div class="grp"><button type="button" class="row" style="color:var(--p)" onclick="blkAdd()"><span class="ic" style="background:none">${I('user',24)}</span><span class="x">حظر المستخدم</span></button></div><p class="note">لن يتمكن المستخدمون المحظورون من مراسلتك أو إضافتك إلى مجموعات. لن يروا صور ملفك الشخصي وقصصك وحالة اتصالك وآخر ظهور لك.</p>
<div class="grp"><h3>${L.length} مستخدمين محظورين</h3>${L.map(c=>`<div class="row">${av(c.c,c.l||c.n,48)}<span class="x">${c.n}<small>${c.k=='b'?'بوت':c.s}</small></span><button type="button" class="kb" onclick="blkMenu('${c.id}')" aria-label="خيارات">⋮</button></div>`).join('')||'<div class="empty">لا يوجد مستخدمون محظورون</div>'}</div></div>`};
function blkAdd(){const bl=PFx('blocked',[])||[];sheet(`<div style="padding:4px 18px 8px;font-weight:700">حظر المستخدم</div><div class="cl">${C.filter(c=>(c.k=='p'||c.k=='b')&&!bl.includes(c.id)).map(c=>`<button type="button" onclick="closeSh();blkDo('${c.id}',1)">${av(c.c,c.l||c.n,40)}<span style="flex:1">${c.n}</span></button>`).join('')||'<p class="note" style="text-align:center;padding:16px">لا يوجد مستخدمون إضافيون</p>'}</div>`)}
function blkMenu(id){sheet(`<div class="cl"><button type="button" style="color:var(--p)" onclick="closeSh();blkDo('${id}',0)">إلغاء الحظر</button></div>`)}
async function blkDo(id,add){const bl=[...(PFx('blocked',[])||[])],i=bl.indexOf(id);if(add&&i<0)bl.push(id);if(!add&&i>=0)bl.splice(i,1);if(await setP({blocked:bl}))toast(add?'تم حظر المستخدم':'تم إلغاء الحظر')}

/* ============ الأجهزة (جلسات حقيقية من الخادم) ============ */
let SESS=null,SLEG=0,SLOAD=0;
async function loadSess(){if(SLOAD)return;SLOAD=1;try{const j=await api('/me/sessions');SESS=j.sessions;SLEG=j.legacy||0}catch(e){SESS=SESS||[]}SLOAD=0;if(R=='s/devices'||R=='s/priv')route()}
const devIcon=(os)=>/ios|iphone|ipad|mac/i.test(os||'')?'#8e8e93':/windows|linux/i.test(os||'')?'#3b8cf6':'#3ddc84';
const sessRow=s=>`<${s.current?'div':'button type="button"'} class="row" ${s.current?'':`onclick="sessMenu('${s.id}')"`}><span class="av" style="width:48px;height:48px;border-radius:50%;background:${devIcon(s.os)};color:#fff;display:grid;place-items:center">${I('mon',24)}</span><span class="x"><b>${esc(s.name||'جهاز غير معروف')}</b><small>همسة · ${esc([s.os,s.browser].filter(Boolean).join(' · ')||'—')}</small><small dir="auto">${esc(s.ip||'')} · ${s.current?'متصل':esc((s.last||'').slice(0,16).replace('T',' '))}</small></span></${s.current?'div':'button'}>`;
SPG.devices=()=>{if(SESS==null)loadSess();const L=SESS||[],cur=L.find(x=>x.current),oth=L.filter(x=>!x.current),ttl=PFx('sessTtl',0);
return hd2('الأجهزة')+`<div class="body" id="set"><div class="grp" style="text-align:center;padding:22px 18px"><div style="color:var(--p)">${I('mon',72)}</div><p style="margin:14px 0;line-height:1.8">تسجيل الدخول في همسة سطح المكتب أو همسة ويب عبر مسح رمز QR.</p><button type="button" class="btn" style="display:flex;gap:10px;justify-content:center;align-items:center" onclick="toast('تسجيل الدخول برمز QR سيتوفر قريباً؛ استخدم الآن رقم هاتفك ورمز التحقق')">إضافة جهاز ${I('qr',20)}</button></div>
<div class="grp"><h3>هذا الجهاز</h3>${cur?sessRow(cur):'<div class="empty">'+(SESS==null?'جارٍ التحميل…':'—')+'</div>'}${oth.length||SLEG?`<button type="button" class="row dg" onclick="sessEndAll()"><span class="x">إنهاء جميع الجلسات الأخرى</span>${I('hand',22)}</button>`:''}</div><p class="note">لتسجيل الخروج من جميع الأجهزة عدا هذا الجهاز.</p>
<div class="grp"><h3>الجلسات النشطة</h3>${oth.map(sessRow).join('')||`<div class="empty">${SLEG?SLEG+' جلسة سابقة':'لا توجد جلسات أخرى'}</div>`}</div><p class="note">تظهر هنا الأجهزة التي سجّلت الدخول منها فعلاً بحسابك. اضغط على جلسة لإنهائها.</p>
<div class="grp"><button type="button" class="row" style="color:var(--p)" onclick="sessTtl()"><span class="x">إنهاء تلقائي للجلسات القديمة<small>${ttl?({7:'بعد أسبوع',30:'بعد شهر',90:'بعد 3 أشهر',180:'بعد 6 أشهر',365:'بعد سنة'}[ttl]):'معطّل'}</small></span></button></div></div>`};
function sessMenu(id){const s=(SESS||[]).find(x=>x.id==id);if(!s)return;sheet(`<div class="cl"><div style="padding:6px 18px 10px"><b>${esc(s.name||'جهاز')}</b><br><small style="color:var(--mu)">${esc(s.os||'')} · ${esc(s.browser||'')}</small></div><button type="button" style="color:var(--red)" onclick="closeSh();sessEnd('${id}')">إنهاء هذه الجلسة</button></div>`)}
async function sessEnd(id){try{await api('/me/sessions/end',{b:{id}});SESS=null;toast('تم إنهاء الجلسة');route()}catch(e){er(e)}}
function sessEndAll(){dlg(`<h3>إنهاء جميع الجلسات الأخرى؟</h3><p class="note" style="padding:4px 0 8px">سيُسجَّل خروجك من كل الأجهزة عدا هذا الجهاز.</p><div class="dbt"><button type="button" onclick="closeDlg()">إلغاء</button><button type="button" style="color:var(--red)" onclick="sessEndAll2()">إنهاء</button></div>`)}
async function sessEndAll2(){closeDlg();try{await api('/me/sessions/end',{b:{others:true}});SESS=null;toast('تم إنهاء الجلسات الأخرى');route()}catch(e){er(e)}}
function sessTtl(){sheet(`<div style="padding:4px 18px 8px;font-weight:700">إنهاء تلقائي للجلسات القديمة</div>${rlist([[0,'معطّل'],[7,'بعد أسبوع'],[30,'بعد شهر'],[90,'بعد 3 أشهر'],[180,'بعد 6 أشهر'],[365,'بعد سنة']],PFx('sessTtl',0),'sessTtl2')}`)}
const sessTtl2=async v=>{closeSh();if(await setP({sessTtl:+v},1)){SESS=null;route()}};


const _pg2=page;page=function(k){return SPG[k]?SPG[k]():_pg2(k)};
if(S.tk&&LS.get('hamsa_in'))loadSess();
