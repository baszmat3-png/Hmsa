'use strict';
/* بوت «شرح الصور»: يرسل المستخدم صورة (مع سؤال اختياري) فيشرحها الذكاء الاصطناعي بالعربية.
 * يلزم ANTHROPIC_API_KEY. متغيرات اختيارية:
 *   VISION_BOT=0        تعطيل البوت
 *   ANTHROPIC_MODEL     (الافتراضي claude-sonnet-5-5)
 *   VISION_PER_HOUR=10  عدد الصور لكل مستخدم في الساعة
 *   VISION_PARALLEL=3   عدد الطلبات المتزامنة
 *   ANTHROPIC_API_URL   لاختبار محلي فقط
 */
module.exports = function (ctx, kit) {
  const { getImg, limit } = ctx;
  const ENABLED = process.env.VISION_BOT !== '0';
  const KEY = () => process.env.ANTHROPIC_API_KEY || '';
  const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
  const API = process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages';
  const PER_HOUR = +process.env.VISION_PER_HOUR || 10, PAR = +process.env.VISION_PARALLEL || 3;
  const DEF = { id: 'hamsa-bot-vision', username: 'vision_bot', name: 'شارح الصور', bio: 'أرسل صورة وسأشرحها لك 🖼️' };
  const HELP = 'مرحباً! أنا بوت شرح الصور 🖼️\n\n' +
    '• أرسل لي أي صورة وسأشرحها بالعربية.\n' +
    '• اكتب سؤالك مع الصورة (مثلاً: «ما اسم هذا الجهاز؟») لأجيب عنه.\n' +
    '• بعد الصورة يمكنك إرسال أسئلة نصية عنها خلال 15 دقيقة.\n' +
    '• أقرأ النصوص داخل الصور وأشرحها، وأفسّر المخططات والرسوم.\n\n' +
    'تنبيه: تُرسل الصورة إلى خدمة ذكاء اصطناعي خارجية للتحليل. للصور الطبية الشرح تعليمي فقط ولا يغني عن رأي الطبيب.';
  const SYSTEM = 'أنت مساعد يشرح الصور لطلاب وأشخاص يتحدثون العربية. اكتب بالعربية الفصحى المبسّطة وبنص عادي دون أي رموز تنسيق ' +
    '(لا نجوم ولا #). ابدأ بوصف موجز لما في الصورة، ثم اشرح التفاصيل المهمة في نقاط قصيرة مرقّمة، وإن وُجد نص في الصورة فانقله ثم اشرحه. ' +
    'إن كانت الصورة طبية (أشعة، تخطيط، جهاز، دواء) فاشرحها لغرض تعليمي ولا تقدّم تشخيصاً نهائياً، وأضف سطراً قصيراً ينبّه إلى مراجعة المختص. ' +
    'إن لم تكن متأكداً من شيء فقل ذلك صراحة. اجعل الجواب مختصراً (أقل من 350 كلمة) إلا إن طُلب التفصيل.';

  const last = new Map();  // آخر صورة لكل مستخدم للأسئلة التالية
  let running = 0;

  const user = () => kit.mkUser(DEF);
  const welcome = u => { if (ENABLED) { user(); kit.welcomeOnce(DEF, u, HELP); } };

  function parseData(d) {
    const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+\/=]+)$/.exec(d || ''); return m ? { type: m[1], data: m[2] } : null;
  }
  async function ask(img, question) {
    const r = await (ctx.fetch || fetch)(API, {
      method: 'POST', signal: AbortSignal.timeout(90e3),
      headers: { 'content-type': 'application/json', 'x-api-key': KEY(), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1400, system: SYSTEM, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: img.type, data: img.data } }, { type: 'text', text: question || 'اشرح لي هذه الصورة.' }] }] })
    });
    if (!r.ok) { const t = await r.text().catch(() => ''); const e = new Error('api ' + r.status + ' ' + t.slice(0, 200)); e.status = r.status; throw e; }
    const j = await r.json();
    return ((j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n') || '').trim();
  }

  async function handle(u, msg) {
    const text = String(msg.x || '').trim();
    if (!ENABLED) return kit.say(DEF.id, u, 'البوت متوقف مؤقتاً.');
    if (!KEY()) return kit.say(DEF.id, u, 'خدمة شرح الصور غير مفعّلة بعد على الخادم.');
    let img = msg.img ? parseData(getImg(msg.img)) : null, follow = false;
    if (!img) {
      if (/^\/?(start|help)$|مساعدة|ابدأ|بدء/i.test(text) || !text) return kit.say(DEF.id, u, HELP);
      const l = last.get(u.id);
      if (!l || Date.now() - l.t > 15 * 60e3) return kit.say(DEF.id, u, 'أرسل لي صورة أولاً لأشرحها 🖼️');
      img = l.img; follow = true;
    } else last.set(u.id, { img, t: Date.now() });
    if (last.size > 2000) last.delete(last.keys().next().value);
    if (!limit('vis:' + u.id, PER_HOUR, 3600e3)) return kit.say(DEF.id, u, 'وصلت للحد الأقصى من الطلبات هذه الساعة، حاول لاحقاً ⏳');
    if (running >= PAR) return kit.say(DEF.id, u, 'البوت مشغول الآن، أعد المحاولة بعد لحظات.');
    running++; const stop = kit.typing(DEF.id, u.id);
    kit.say(DEF.id, u, follow ? '⏳ أفكّر في سؤالك…' : '⏳ أحلّل الصورة…');
    try {
      const ans = await ask(img, text);
      if (!ans) throw new Error('empty');
      for (const part of kit.chunk(ans, 1800)) kit.say(DEF.id, u, part);
    } catch (e) {
      console.error('vision:', String(e.message || e).slice(0, 200));
      kit.say(DEF.id, u, e.status === 429 || e.status === 529 ? 'الخدمة مزدحمة الآن، حاول بعد قليل.' : '❌ تعذّر تحليل الصورة، حاول مرة أخرى.');
    } finally { stop(); running--; }
  }
  const onMessage = (from, to, msg) => { if (to.id === DEF.id && from.id !== DEF.id) setImmediate(() => handle(from, msg).catch(e => console.error('vision:', e))); };
  return { id: DEF.id, enabled: ENABLED, user, welcome, onMessage };
};
