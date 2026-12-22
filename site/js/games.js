/* Mini games. Each game adapts to the child's age and scores 0–5 (stars = score × 2). */
export const GAMES = [
  { id: "math", icon: "🔢", cat: "smart" },
  { id: "memory", icon: "🧠", cat: "smart" },
  { id: "pattern", icon: "🧩", cat: "smart" },
  { id: "choices", icon: "💚", cat: "morals" }
];
export const ROUNDS = 5, STARS_PER_POINT = 2;

export const GT = {
  en: { corner: "Game corner", cornerSub: (a, b) => `${a} of ${b} game stars today`, cornerOff: "Play and learn",
    math: "Numbers", memory: "Memory match", pattern: "What comes next?", choices: "Good choices",
    q: (i, n) => `${i} / ${n}`, howMany: "How many do you see?", next: "Next", finish: "See result",
    great: ["Excellent!", "Well done!", "Super!", "Great job!"], oops: "Not quite. The right answer is shown in green.",
    doneTitle: "Well done!", score: (a, b) => `${a} of ${b} correct`, earned: n => `+${n} stars`,
    capReached: "You collected all game stars for today. You can keep playing for fun!",
    again: "Play again", close: "Close", moves: n => `Moves: ${n}`, pairs: (a, b) => `Pairs: ${a} / ${b}`,
    findPairs: "Find all the matching pairs", choose: "What is the best thing to do?", listen: "Listen", soundOn: "Turn sound on", soundOff: "Turn sound off" },
  ar: { corner: "ركن الألعاب", cornerSub: (a, b) => `${a} من ${b} نجمة من الألعاب اليوم`, cornerOff: "العب وتعلّم",
    math: "الأرقام", memory: "تطابق الذاكرة", pattern: "ماذا يأتي بعد؟", choices: "الاختيار الصحيح",
    q: (i, n) => `${i} / ${n}`, howMany: "كم عددها؟", next: "التالي", finish: "النتيجة",
    great: ["ممتاز!", "أحسنت!", "رائع!", "بطل!"], oops: "ليست هذه. الإجابة الصحيحة باللون الأخضر.",
    doneTitle: "أحسنت!", score: (a, b) => `${a} من ${b} إجابات صحيحة`, earned: n => `+${n} نجمة`,
    capReached: "جمعت كل نجوم الألعاب لهذا اليوم. يمكنك اللعب للمتعة!",
    again: "العب مرة أخرى", close: "إغلاق", moves: n => `المحاولات: ${n}`, pairs: (a, b) => `الأزواج: ${a} / ${b}`,
    findPairs: "اعثر على كل البطاقات المتشابهة", choose: "ما التصرف الأفضل؟", listen: "استمع", soundOn: "تشغيل الصوت", soundOff: "كتم الصوت" }
};

/* ---------- helpers ---------- */
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function numOptions(ans, spread = 4) {
  const set = new Set([ans]);
  while (set.size < 4) { const v = ans + rnd(-spread, spread); if (v >= 0 && v !== ans) set.add(v); }
  const opts = shuffle([...set]);
  return { options: opts.map(String), answer: opts.indexOf(ans) };
}
const band = age => age <= 5 ? 0 : age <= 8 ? 1 : 2;

/* ---------- question generators ---------- */
const THINGS = ["🍎", "⭐", "🐟", "🌸", "🚗", "🎈", "🍪", "🐞"];
function mathQ(age) {
  const b = band(age);
  if (b === 0) {
    const n = rnd(1, 10), e = pick(THINGS);
    return { prompt: `<div class="count">${e.repeat(n)}</div>`, ask: "howMany", ...numOptions(n, 3) };
  }
  let a, c, op, ans;
  if (b === 1) {
    op = pick(["+", "−"]); a = rnd(1, 12); c = rnd(1, 9);
    if (op === "−" && c > a) [a, c] = [c, a];
    ans = op === "+" ? a + c : a - c;
  } else {
    op = pick(["×", "÷", "+", "−"]);
    if (op === "×") { a = rnd(2, 12); c = rnd(2, 10); ans = a * c; }
    else if (op === "÷") { c = rnd(2, 10); ans = rnd(2, 10); a = c * ans; }
    else { a = rnd(20, 99); c = rnd(10, 60); if (op === "−" && c > a) [a, c] = [c, a]; ans = op === "+" ? a + c : a - c; }
  }
  return { prompt: `<div class="eq" dir="ltr">${a} ${op} ${c} = ?</div>`, ...numOptions(ans, b === 2 ? 10 : 4) };
}
const SETS = [["🔴", "🔵", "🟢", "🟡"], ["🐱", "🐶", "🐰", "🐸"], ["⭐", "🌙", "☀️", "☁️"], ["🍎", "🍌", "🍇", "🍊"]];
function patternQ(age) {
  const b = band(age);
  if (b < 2 && (b === 0 || Math.random() < .6)) {
    const s = shuffle(pick(SETS));
    const unit = b === 0 ? pick([[0, 1], [0, 0, 1]]) : pick([[0, 1, 2], [0, 0, 1], [0, 1, 1], [0, 1, 2, 3]]);
    const len = unit.length * 2 + rnd(0, unit.length - 1);
    const seq = Array.from({ length: len + 1 }, (_, i) => s[unit[i % unit.length]]);
    const ans = seq.pop(), opts = shuffle(s.slice(0, 4));
    return { prompt: `<div class="seq">${seq.join(" ")} <b>?</b></div>`, options: opts, answer: opts.indexOf(ans), emoji: true };
  }
  let seq;
  const kind = b === 1 ? pick(["add", "add", "sub"]) : pick(["add", "sub", "dbl", "grow", "sq"]);
  const st = rnd(1, b === 1 ? 10 : 20), k = rnd(2, b === 1 ? 5 : 9);
  if (kind === "add") seq = [0, 1, 2, 3, 4].map(i => st + i * k);
  if (kind === "sub") seq = [0, 1, 2, 3, 4].map(i => st + 4 * k - i * k);
  if (kind === "dbl") { const s0 = rnd(1, 5); seq = [0, 1, 2, 3, 4].map(i => s0 * 2 ** i); }
  if (kind === "grow") { seq = [st]; for (let i = 1; i < 5; i++) seq.push(seq[i - 1] + i); }
  if (kind === "sq") { const s0 = rnd(1, 4); seq = [0, 1, 2, 3, 4].map(i => (s0 + i) ** 2); }
  const ans = seq.pop();
  return { prompt: `<div class="seq" dir="ltr">${seq.join(", ")}, <b>?</b></div>`, ...numOptions(ans, Math.max(3, Math.round(ans * .15))) };
}
/* [situation, best, other, other] in both languages */
const SITUATIONS = [
  [["You found a wallet at school.", "Give it to the teacher", "Keep it", "Leave it on the floor"], ["وجدت محفظة في المدرسة.", "أسلّمها للمعلم", "آخذها لنفسي", "أتركها على الأرض"]],
  [["Your friend fell down while playing.", "Help them up and ask if they are OK", "Laugh", "Keep playing"], ["سقط صديقك أثناء اللعب.", "أساعده على النهوض وأطمئن عليه", "أضحك عليه", "أكمل اللعب"]],
  [["You broke a glass by mistake.", "Tell my parents the truth", "Hide the pieces", "Blame my brother"], ["كسرتَ كأسًا دون قصد.", "أخبر والديّ بالحقيقة", "أخبّئ القطع", "ألوم أخي"]],
  [["A guest arrives at your home.", "Greet them with salam and a smile", "Ignore them", "Hide in my room"], ["وصل ضيف إلى بيتكم.", "أسلّم عليه بابتسامة", "أتجاهله", "أختبئ في غرفتي"]],
  [["Your sister wants to play with your toy.", "Share and take turns", "Shout at her", "Hide the toy"], ["أختك تريد اللعب بلعبتك.", "أشاركها ونتبادل الأدوار", "أصرخ عليها", "أخبّئ اللعبة"]],
  [["Grandma is carrying heavy bags.", "Help her carry them", "Just watch", "Walk away"], ["جدتك تحمل أكياسًا ثقيلة.", "أساعدها في حملها", "أتفرج فقط", "أمشي بعيدًا"]],
  [["Mum calls you while you are playing.", "Answer and go to her", "Pretend not to hear", "Shout “Later!”"], ["أمك تناديك وأنت تلعب.", "أجيبها وأذهب إليها", "أتظاهر أني لم أسمع", "أصرخ: «بعدين!»"]],
  [["A new child is sitting alone.", "Invite them to play", "Ignore them", "Make fun of them"], ["طفل جديد يجلس وحده.", "أدعوه ليلعب معنا", "أتجاهله", "أسخر منه"]],
  [["It is time to eat.", "Wash my hands and say Bismillah", "Start eating right away", "Take food from others’ plates"], ["حان وقت الطعام.", "أغسل يديّ وأقول بسم الله", "أبدأ الأكل فورًا", "آخذ من صحون الآخرين"]],
  [["You see litter in the park.", "Put it in the bin", "Kick it", "Leave it there"], ["رأيت قمامة في الحديقة.", "أضعها في السلة", "أركلها", "أتركها مكانها"]],
  [["You lost a game.", "Congratulate the winner", "Get angry", "Cheat next time"], ["خسرت في لعبة.", "أهنّئ الفائز", "أغضب", "أغش في المرة القادمة"]],
  [["Someone gives you a gift.", "Say thank you", "Say I don’t like it", "Take it silently"], ["أهداك أحدهم هدية.", "أقول شكرًا", "أقول لا تعجبني", "آخذها دون كلام"]],
  [["A friend is being mean to another child.", "Kindly ask them to stop", "Laugh along", "Join in"], ["صديقك يسيء إلى طفل آخر.", "أطلب منه بلطف أن يتوقف", "أضحك معه", "أشاركه"]],
  [["You promised to help your dad.", "Keep my promise", "Forget about it", "Say I’m busy"], ["وعدت أباك أن تساعده.", "أفي بوعدي", "أنسى الأمر", "أقول إني مشغول"]],
  [["An older person is speaking.", "Listen politely", "Interrupt them", "Play on my tablet"], ["شخص كبير يتحدث.", "أستمع بأدب", "أقاطعه", "ألعب بجهازي"]],
  [["You made a mess in the kitchen.", "Clean it up", "Leave it for mum", "Say it wasn’t me"], ["أحدثت فوضى في المطبخ.", "أنظّفها", "أتركها لأمي", "أقول لست أنا"]]
];
function choicesQueue(lang) {
  return shuffle(SITUATIONS.map((_, i) => i)).slice(0, ROUNDS).map(sid => {
    const [q, ...opts] = SITUATIONS[sid][lang === "ar" ? 1 : 0];
    const order = shuffle([0, 1, 2]);
    // sid/order let the app find the recorded voice for the situation and each option.
    return { prompt: `<div class="situ">${q}</div>`, ask: "choose", options: order.map(i => opts[i]), answer: order.indexOf(0), text: true, sid, order };
  });
}

/* ---------- game state ---------- */
const CARDS = ["🐶", "🐱", "🦁", "🐼", "🐸", "🐧", "🐢", "🦋", "🐝", "🐬", "🦉", "🐰"];
export function newGame(id, age, lang) {
  const g = { id, age, i: 0, score: 0, picked: null, done: false };
  if (id === "memory") {
    const pairs = [3, 6, 8][band(age)];
    g.cards = shuffle(shuffle(CARDS).slice(0, pairs).flatMap(e => [e, e])).map(e => ({ e, open: false, ok: false }));
    g.pairs = pairs; g.found = 0; g.moves = 0; g.up = [];
  } else if (id === "choices") g.qs = choicesQueue(lang);
  else g.qs = Array.from({ length: ROUNDS }, () => (id === "math" ? mathQ : patternQ)(age));
  return g;
}
/* Returns "wait" when the UI should call act(g,"unflip") after a short pause. */
export function act(g, what, val) {
  if (g.done) return;
  if (g.id === "memory") {
    if (what === "unflip") { g.up.forEach(i => g.cards[i].open = false); g.up = []; return; }
    const i = Number(val), c = g.cards[i];
    if (!c || c.open || c.ok) return;
    if (g.up.length === 2) { g.up.forEach(j => g.cards[j].open = false); g.up = []; }
    c.open = true; g.up.push(i);
    if (g.up.length < 2) return;
    g.moves++;
    const [a, b] = g.up.map(j => g.cards[j]);
    if (a.e === b.e) {
      a.ok = b.ok = true; g.up = []; g.found++;
      if (g.found === g.pairs) { g.done = true; g.score = Math.max(1, Math.min(ROUNDS, ROUNDS - Math.floor((g.moves - g.pairs) / Math.max(2, g.pairs / 2)))); }
      return;
    }
    return "wait";
  }
  if (what === "pick" && g.picked === null) { g.picked = Number(val); g.cheer = rnd(0, 3); if (g.picked === g.qs[g.i].answer) g.score++; }
  if (what === "next" && g.picked !== null) { g.picked = null; g.i++; if (g.i >= g.qs.length) g.done = true; }
}

/* ---------- views ---------- */
export function view(g, lang, result, snd) {
  const L = GT[lang], meta = GAMES.find(x => x.id === g.id);
  const head = `<div class="ghead"><button class="btn small" data-act="gameClose">✕ ${L.close}</button>
    <h2>${meta.icon} ${L[g.id]}</h2>
    <span class="gprog">${g.done ? "" : g.id === "memory" ? L.pairs(g.found, g.pairs) : L.q(g.i + 1, g.qs.length)}</span>
    ${snd ? `<button class="btn small" data-act="gmute" aria-pressed="${!snd.on}" aria-label="${snd.on ? L.soundOff : L.soundOn}" title="${snd.on ? L.soundOff : L.soundOn}">${snd.on ? "🔊" : "🔇"}</button>` : ""}</div>`;
  if (g.done) {
    const total = g.id === "memory" ? ROUNDS : g.qs.length;
    return `${head}<div class="gdone"><div class="bigstar">⭐</div><h2>${L.doneTitle}</h2>
      <p>${g.id === "memory" ? L.moves(g.moves) : L.score(g.score, total)}</p>
      ${result.stars > 0 ? `<p class="earn">${L.earned(result.stars)}</p>` : result.capped ? `<p class="note">${L.capReached}</p>` : ""}
      <div class="two"><button class="btn sun" data-act="gameAgain">${L.again}</button><button class="btn" data-act="gameClose">${L.close}</button></div></div>`;
  }
  if (g.id === "memory") {
    const cols = g.cards.length <= 6 ? 3 : 4;
    return `${head}<p class="gask">${L.findPairs}</p><div class="mem" style="grid-template-columns:repeat(${cols},1fr)">${g.cards.map((c, i) =>
      `<button class="mcard ${c.open || c.ok ? "open" : ""} ${c.ok ? "ok" : ""}" data-act="g" data-id="flip:${i}" aria-label="${c.open || c.ok ? c.e : "?"}">${c.open || c.ok ? c.e : "★"}</button>`).join("")}</div>
      <p class="gask muted">${L.moves(g.moves)}</p>`;
  }
  const q = g.qs[g.i], shown = g.picked !== null;
  const ask = q.ask ? L[q.ask] : g.id === "pattern" ? L.pattern : "";
  const voiced = snd && q.sid !== undefined, say = (id, label) => voiced ? `<button type="button" class="say" data-act="gsay" data-id="${id}" aria-label="${L.listen}: ${label}" title="${L.listen}">🔊</button>` : "";
  return `${head}<div class="qbox">${ask ? `<p class="gask">${ask}</p>` : ""}${voiced ? `<div class="situ-row">${q.prompt}${say("q", L.listen)}</div>` : q.prompt}</div>
    <div class="opts ${q.text ? "text" : ""} ${q.emoji ? "emoji" : ""}">${q.options.map((o, i) => {
      const cls = shown ? (i === q.answer ? "right" : i === g.picked ? "wrong" : "dim") : "";
      const btn = `<button class="opt ${cls}" data-act="g" data-id="pick:${i}" ${shown ? "disabled" : ""}>${o}</button>`;
      return voiced ? `<div class="optrow">${btn}${say("o:" + i, o)}</div>` : btn;
    }).join("")}</div>
    ${shown ? `<p class="gfeed ${g.picked === q.answer ? "ok" : "bad"}" role="status">${g.picked === q.answer ? L.great[g.cheer || 0] : L.oops}</p>
      <button class="btn sun wide" data-act="g" data-id="next:0">${g.i + 1 < g.qs.length ? L.next : L.finish}</button>` : ""}`;
}
