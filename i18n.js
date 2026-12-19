/* همسة: اللغة الإنجليزية — ترجمة الواجهة وقت العرض + اتجاه LTR. يُحمَّل في آخر الصفحة */
(function () {
  const en = S.lang == 'en', d = document.documentElement;
  d.lang = en ? 'en' : 'ar'; d.dir = en ? 'ltr' : 'rtl';
  window.setLang = l => { S.lang = l; save(); location.reload(); };
  window.langSheet = () => sheet(`<div class="grp" style="margin:0"><h3>${en ? 'Language' : 'اللغة'}</h3><button class="row" onclick="setLang('ar')"><span class="x">العربية</span>${!en ? '<span style="color:var(--p)">✓</span>' : ''}</button><button class="row" onclick="setLang('en')"><span class="x">English</span>${en ? '<span style="color:var(--p)">✓</span>' : ''}</button></div>`);
  if (!en || typeof EN_DICT == 'undefined') return;
  const AR = /[\u0600-\u06FF]/, exact = new Map(Object.entries(EN_DICT)), subs = Object.entries(EN_DICT).filter(e => e[0].length >= 6).sort((a, b) => b[0].length - a[0].length);
  const tr = t => {
    if (!AR.test(t)) return t;
    const c = t.trim(), lead = t.slice(0, t.indexOf(c)), trail = t.slice(lead.length + c.length);
    if (exact.has(c)) return lead + exact.get(c) + trail;
    let o = c; for (const [k, v] of subs) if (o.includes(k)) o = o.split(k).join(v);
    return lead + o + trail;
  };
  const AT = ['placeholder', 'title', 'aria-label', 'alt'];
  const walk = n => {
    if (n.nodeType == 3) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType != 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    if (n.closest && n.closest('#msgs') && !n.closest('.sysm')) return;
    for (const a of AT) if (n.hasAttribute(a)) { const v = tr(n.getAttribute(a)); if (v !== n.getAttribute(a)) n.setAttribute(a, v); }
    if (n.tagName == 'TEXTAREA') return;
    n.childNodes.forEach(walk);
  };
  let q = [], busy = 0;
  const run = () => { busy = 0; const l = q; q = []; l.forEach(n => n.isConnected && walk(n)); };
  new MutationObserver(ms => {
    for (const m of ms) { if (m.type == 'characterData') q.push(m.target); else m.addedNodes.forEach(n => q.push(n)); }
    if (!busy) { busy = 1; requestAnimationFrame(run); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  walk(document.body);
})();
