'use strict';
/* مركز بوتات همسة: يجمع البوتات الثلاثة (تحميل المقاطع، شرح الصور، المحاضرات) خلف واجهة واحدة يستعملها server.js */
module.exports = function (ctx) {
  const kit = require('./botkit')(ctx);
  const dl = require('./bot')(ctx);
  const vision = require('./vision')(ctx, kit);
  const lectures = require('./lectures')(ctx, kit);
  const mods = [dl, vision, lectures];
  return {
    get enabled() { return mods.some(m => m.enabled); },
    user() { for (const m of mods) if (m.enabled) m.user(); },
    welcome(u) { if (u.bot) return; for (const m of mods) if (m.enabled) m.welcome(u); },
    onMessage(from, to, msg, req) { if (!to || !to.bot) return; for (const m of mods) if (m.enabled) m.onMessage(from, to, msg, req); },
    serve(req, res, url) { if (url.pathname.startsWith('/l/')) return lectures.serve(req, res, url); return dl.serve(req, res, url); }
  };
};
