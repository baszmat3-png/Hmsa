/* همسة: خرائط Mapbox — اختيار الموقع عند الإرسال + معاينة خريطة داخل الرسالة */
const MB = { tk: null, p: null };
const mbToken = () => MB.p || (MB.p = fetch('/api/map').then(r => r.json()).then(j => MB.tk = j.token || '').catch(() => MB.tk = ''));
const mbLoad = () => MB.gl || (MB.gl = new Promise((ok, no) => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://api.mapbox.com/mapbox-gl-js/v3.37.0/mapbox-gl.css'; document.head.appendChild(l);
  const s = document.createElement('script'); s.src = 'https://api.mapbox.com/mapbox-gl-js/v3.37.0/mapbox-gl.js'; s.onload = ok; s.onerror = () => { MB.gl = null; no(); }; document.head.appendChild(s);
}));
let mbMap = null;
async function mbClose() { const o = $('#mp'); if (mbMap) { try { mbMap.remove(); } catch (e) { } mbMap = null; } o && o.remove(); }
const mbSend = id => { const c = mbMap.getCenter(), la = +c.lat.toFixed(6), lo = +c.lng.toFixed(6); mbClose(); push(id, { out: 1, x: '📍 موقع: ' + la.toFixed(4) + ', ' + lo.toFixed(4), ll: [la, lo], t: now(), ck: 1 }); };
const mbHere = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => mbMap && mbMap.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 16 }), () => toast('تعذّر تحديد الموقع')) : toast('الموقع غير متاح');
const mbOld = loc;
loc = async function (id) {
  closeSh(); await mbToken(); if (!MB.tk) return mbOld(id);
  try { await mbLoad(); } catch (e) { return mbOld(id); }
  const d = document.createElement('div'); d.id = 'mp';
  d.innerHTML = `<div class="mph"><button type="button" class="ib" onclick="mbClose()" aria-label="إغلاق">✕</button><b>إرسال موقع</b></div><div id="mpm"></div><div class="mpc">📍</div><div class="mpb"><button type="button" class="btn s" onclick="mbHere()">موقعي الحالي</button><button type="button" class="btn" onclick="mbSend('${id}')">إرسال هذا الموقع</button></div>`;
  $('#app').appendChild(d); mapboxgl.accessToken = MB.tk;
  mbMap = new mapboxgl.Map({ container: 'mpm', style: 'mapbox://styles/mapbox/streets-v12', center: [44.3661, 33.3152], zoom: 11 });
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => mbMap && mbMap.jumpTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 15 }), () => { }, { timeout: 6000 });
};
/* معاينة الخريطة داخل فقاعة الرسالة */
async function mbDeco(box) {
  if (!box || !box.querySelectorAll) return; await mbToken(); if (!MB.tk) return;
  const id = R.split('/')[1];
  box.querySelectorAll('.m[data-i]:not([data-mb])').forEach(el => {
    el.dataset.mb = 1; const m = (M[id] || [])[+el.dataset.i]; if (!m || !m.ll) return;
    const [la, lo] = m.ll, im = new Image(); im.className = 'pic'; im.alt = 'خريطة'; im.onerror = () => im.remove();
    im.src = `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-s+6c4df6(${lo},${la})/${lo},${la},14,0/320x180@2x?access_token=${MB.tk}`;
    el.insertBefore(im, el.firstChild);
  });
}
const mbBind = bindMsgs;
bindMsgs = function (m) { mbBind(m); mbDeco(m); };
const mbDraw = rmDraw;
rmDraw = function () { mbDraw.apply(this, arguments); mbDeco($('#msgs')); };
