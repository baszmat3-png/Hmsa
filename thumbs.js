/* همسة: معاينة مصغّرة لأول صفحة من ملفات PDF وWord وExcel (تُولَّد على جهازك ولا تُرفع) */
const XT = { libs: {}, cv: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } };
const xtJs = u => XT.libs[u] || (XT.libs[u] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete XT.libs[u]; no(); }; document.head.appendChild(s); }));
const XTW = 192, xtHasAr = t => /[\u0600-\u06FF]/.test(t);
function xtPage() { const c = XT.cv(XTW, XTW), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, XTW, XTW); return [c, g]; }
async function xtPdf(f) {
  const lib = XT.pdf || (XT.pdf = await import('/vendor/pdf.min.mjs')); lib.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs';
  const task = lib.getDocument({ data: await f.arrayBuffer() }), doc = await task.promise, pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), k = XTW / v0.width, v = pg.getViewport({ scale: k });
  const c = XT.cv(XTW, XTW), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, XTW, XTW);
  await pg.render({ canvasContext: g, viewport: v }).promise; try { task.destroy(); } catch (e) { } return c;
}
const xtXml = async (z, p) => { const e = z.file(p); return e ? new DOMParser().parseFromString(await e.async('string'), 'text/xml') : null; };
async function xtDocx(f) {
  await xtJs('/vendor/jszip.min.js'); const z = await JSZip.loadAsync(f), d = await xtXml(z, 'word/document.xml'); if (!d) throw 0;
  const ps = [...d.getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('w:t')].map(t => t.textContent).join('').trim()).filter(Boolean).slice(0, 14);
  const [c, g] = xtPage(); let y = 16; const ar = ps.some(xtHasAr);
  g.direction = ar ? 'rtl' : 'ltr'; g.textAlign = ar ? 'right' : 'left'; const x = ar ? XTW - 14 : 14, mw = XTW - 28;
  ps.forEach((t, i) => {
    if (y > XTW - 6) return; g.fillStyle = i == 0 ? '#111' : '#444'; g.font = (i == 0 ? 'bold 13px ' : '10px ') + 'sans-serif';
    let line = ''; for (const w of t.split(/\s+/)) { const n = line ? line + ' ' + w : w; if (g.measureText(n).width > mw && line) { g.fillText(line, x, y); y += i == 0 ? 16 : 13; line = w; if (y > XTW - 6) return; } else line = n; }
    if (line && y <= XTW - 6) { g.fillText(line, x, y); y += i == 0 ? 20 : 15; }
  });
  g.strokeStyle = '#2b579a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(XTW, 0); g.stroke(); return c;
}
async function xtXlsx(f) {
  await xtJs('/vendor/jszip.min.js'); const z = await JSZip.loadAsync(f);
  const names = Object.keys(z.files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(), sh = names.length ? await xtXml(z, names[0]) : null; if (!sh) throw 0;
  const ss = await xtXml(z, 'xl/sharedStrings.xml'), strs = ss ? [...ss.getElementsByTagName('si')].map(s => [...s.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const col = r => { let n = 0; for (const ch of r.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const rows = [...sh.getElementsByTagName('row')].slice(0, 9).map(r => { const o = []; [...r.getElementsByTagName('c')].forEach(c => { const v = c.getElementsByTagName('v')[0], t = c.getAttribute('t'); const is = c.getElementsByTagName('t')[0]; o[col(c.getAttribute('r') || 'A1')] = t == 's' && v ? strs[+v.textContent] || '' : t == 'inlineStr' && is ? is.textContent : v ? v.textContent : ''; }); return o; });
  const nc = Math.min(4, Math.max(1, ...rows.map(r => r.length))), cw = (XTW - 8) / nc, [c, g] = xtPage(); g.font = '10px sans-serif'; g.textBaseline = 'middle'; const ar = rows.some(r => r.some(t => xtHasAr(t || ''))); g.direction = ar ? 'rtl' : 'ltr';
  rows.forEach((r, i) => {
    const y = 4 + i * 20; g.fillStyle = i == 0 ? '#e6f2ea' : i % 2 ? '#fff' : '#f7f7f7'; g.fillRect(4, y, XTW - 8, 20);
    for (let j = 0; j < nc; j++) { const t = String(r[j] ?? ''), x0 = ar ? XTW - 4 - (j + 1) * cw : 4 + j * cw; g.strokeStyle = '#d0d7d3'; g.strokeRect(x0, y, cw, 20); g.fillStyle = i == 0 ? '#0b6b3a' : '#333'; g.font = (i == 0 ? 'bold ' : '') + '10px sans-serif'; g.textAlign = ar ? 'right' : 'left'; g.save(); g.beginPath(); g.rect(x0, y, cw, 20); g.clip(); g.fillText(t, ar ? x0 + cw - 4 : x0 + 4, y + 10); g.restore(); }
  });
  g.fillStyle = '#217346'; g.fillRect(0, 0, XTW, 3); return c;
}
async function xtMake(f) {
  const n = (f.name || '').toLowerCase(); let c = null;
  if (f.type == 'application/pdf' || n.endsWith('.pdf')) c = await xtPdf(f);
  else if (n.endsWith('.docx')) c = await xtDocx(f);
  else if (n.endsWith('.xlsx')) c = await xtXlsx(f);
  return c ? c.toDataURL('image/jpeg', .72) : '';
}
const _xtAddF = addF;
addF = function (id, f) {
  _xtAddF(id, f);
  if (!/\.(pdf|docx|xlsx)$/i.test(f.name || '') && f.type != 'application/pdf') return;
  const m = (M[id] || []).slice().reverse().find(x => x.ff === f); if (!m) return;
  xtMake(f).then(u => { if (u) { m.th = u; if (R == 'chat/' + id) { const k = $('#msgs'), st = k && k.scrollTop; route(); const n = $('#msgs'); if (n && st != null) n.scrollTop = st; } } }).catch(() => { });
};
