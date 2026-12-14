// Usage: node record.js [maxSeconds]  — writes frames/00000.jpg… and timeline.json
const { chromium } = require('playwright');
const fs = require('fs');
const FPS = 30, MAX = Number(process.argv[2] || 999);
const dur = Object.fromEntries(fs.readFileSync('durations.txt', 'utf8').trim().split('\n').map(l => l.split(' ')).map(([k, v]) => [k, +v]));
const words = id => JSON.parse(fs.readFileSync(id + '.json', 'utf8'));

/* ---------- timeline ---------- */
const SC = [
  { id: 'problem', vo: 'v01', voAt: .4, pad: .7 },
  { id: 'reveal', vo: 'v02', voAt: .35, pad: .6 },
  { id: 'signup', app: 1, n: 1, title: 'أنشئ حسابك', vo: 'v03', voAt: .3, min: 8.4 },
  { id: 'child', app: 1, n: 2, title: 'أضف طفلك', vo: 'v04', voAt: .3, min: 7.0 },
  { id: 'task', app: 1, n: 3, title: 'الطفل يُنجز مهمته', vo: 'v05', voAt: .3, min: 5.4 },
  { id: 'approve', app: 1, n: 4, title: 'وأنت توافق', vo: 'v06', voAt: .3, min: 6.4 },
  { id: 'levels', app: 1, n: 5, title: 'مستويات ومكافآت', vo: 'v07', voAt: .5, min: 8.8, skipAt: 0 },
  { id: 'games', app: 1, n: 6, title: 'ركن الألعاب', vo: 'v08', voAt: .3, min: 9.6 },
  { id: 'report', app: 1, n: 7, title: 'تابع تقدّمه', vo: 'v09', voAt: .3, min: 7.2 },
  { id: 'end', vo: 'v10', voAt: .7, pad: 1.8 }
];
let t0 = 0;
for (const s of SC) { s.start = t0; s.dur = Math.max(s.min || 0, s.voAt + dur[s.vo] + (s.pad ?? .5)); t0 += s.dur; }
const TOTAL = t0;

/* subtitles: chunks of ≤5 words, broken at punctuation */
const strip = w => w.replace(/[ً-ْٰ]/g, '');
const subs = [];
const VOTXT = Object.fromEntries(fs.readFileSync('vo.txt', 'utf8').trim().split('\n').map(l => l.split('|')));
for (const s of SC) {
  const ws = words(s.vo), base = s.start + s.voAt;
  let phrases = strip(VOTXT[s.vo]).replace(/[«»]/g, '').split(/(?<=[،,.:!؟…])\s*/).map(x => x.trim()).filter(x => x.replace(/[.…!،:]/g, '').trim());
  // split long phrases
  phrases = phrases.flatMap(p => { const w = p.split(/\s+/); if (w.length <= 7) return [p]; const h = Math.ceil(w.length / 2); return [w.slice(0, h).join(' '), w.slice(h).join(' ')]; });
  let wi = 0;
  phrases.forEach((p, k) => {
    const n = p.split(/\s+/).filter(x => x.replace(/[^\u0600-\u06FFA-Za-z0-9]/g, '')).length;
    const first = ws[Math.min(wi, ws.length - 1)], lastW = ws[Math.min(wi + n - 1, ws.length - 1)];
    wi += n;
    const nxt = ws[wi];
    subs.push({ a: base + first.t - .08, b: nxt ? base + nxt.t - .08 : base + lastW.t + lastW.d + .5, text: p });
  });
}
// make problem-scene subtitles readable: drop punctuation-only gaps
fs.writeFileSync('timeline.json', JSON.stringify({ scenes: SC, subs, total: TOTAL }, null, 1));
console.log('total', TOTAL.toFixed(2), 's');

/* ---------- actions (seconds relative to scene start) ---------- */
const BEST = [...fs.readFileSync('www/app/js/games.js', 'utf8').matchAll(/\["[^"]+",\s*"([^"]+)",\s*"[^"]+",\s*"[^"]+"\]\]/g)].map(m => m[1]);
const A = {
  signup: [['scrollTo', -1.2, '.tabs', 40, 0], ['tap', .6, '[data-act=tab][data-id=up]'],
    ['tap', 1.3, 'input[name=email]'], ['type', 1.5, 'input[name=email]', 'mama@mail.com', .8],
    ['tap', 2.5, 'input[name=password]'], ['type', 2.7, 'input[name=password]', 'Star2026!', .5],
    ['tap', 3.4, 'input[name=password2]'], ['type', 3.6, 'input[name=password2]', 'Star2026!', .5],
    ['tap', 4.4, '[data-form=signUp] button[type=submit]'],
    ['tap', 5.4, 'input[name=pin]'], ['type', 5.6, 'input[name=pin]', '1234', .5],
    ['tap', 6.3, 'input[name=pin2]'], ['type', 6.5, 'input[name=pin2]', '1234', .5],
    ['tap', 7.4, '[data-form=pinSet] button']],
  child: [['tap', .4, 'input[name=name]'], ['type', .6, 'input[name=name]', 'سارة', .5],
    ['tap', 1.4, 'input[name=age]'], ['type', 1.6, 'input[name=age]', '7', .15],
    ['tap', 2.3, 'input[value="🐧"] + span'], ['tap', 3.3, '[data-form=kid] button[type=submit]'],
    ['scrollTo', 4.4, '.tasks', 110, 1.1]],
  task: [['tap', .7, '[data-act=claim]'], ['tap', 2.6, '[data-act=claim]']],
  approve: [['scrollTo', .1, 0, 0, .5], ['tap', .9, '[data-act=gate]'], ['type', 1.4, '#gate-pin', '1234', .5],
    ['tap', 2.3, '[data-form=gate] button[type=submit]'], ['tap', 3.6, '[data-act=approveAll]']],
  levels: [['tap', .2, '[data-act=kids]'], ['seed', .7], ['scrollTo', 2.8, '.trail', 70, .9],
    ['scrollTo', 4.6, '.shop', 70, 1], ['tap', 6.3, '[data-act=buy][data-id=r4]'], ['tap', 7.4, '[data-act=buyYes]']],
  games: [['scrollTo', .2, '.corner', 160, .9], ['tap', 1.5, '[data-act=gameStart][data-id=math]'],
    ['tap', 2.7, '@math'], ['tap', 3.9, '[data-id="next:0"]'], ['tap', 4.8, '@math'],
    ['tap', 5.9, '.ghead [data-act=gameClose]'], ['tap', 6.6, '[data-act=gameStart][data-id=choices]'], ['tap', 7.9, '@choice']],
  report: [['tap', .2, '.ghead [data-act=gameClose]'], ['scrollTo', .6, 0, 0, .4], ['tap', 1.2, '[data-act=gate]'],
    ['type', 1.6, '#gate-pin', '1234', .4], ['tap', 2.3, '[data-form=gate] button[type=submit]'],
    ['scrollTo', 3.0, '[data-act=bonus]', 200, .7], ['tap', 4.0, '[data-act=bonus][data-id=kindness]'],
    ['scrollTo', 5.1, '.meter', 150, .9]]
};
const ACTIONS = [];
for (const s of SC) for (const a of (A[s.id] || [])) ACTIONS.push({ kind: a[0], T: s.start + a[1], args: a.slice(2) });
ACTIONS.sort((a, b) => a.T - b.T);
const taps = ACTIONS.filter(a => a.kind === 'tap').map(a => a.T);
fs.writeFileSync('taps.json', JSON.stringify(taps));

/* ---------- fake Firebase served to the app ---------- */
const fakeApp = `export const initializeApp=c=>({c});`;
const fakeAuth = `let cb=null,cur=null;
export const getAuth=()=>({get currentUser(){return cur}});export const onAuthStateChanged=(a,f)=>{cb=f;setTimeout(()=>f(cur),10);return()=>{}};
const mk=e=>({uid:'u1',email:e,providerData:[{providerId:'password'}],delete:async()=>{}});
export const createUserWithEmailAndPassword=async(a,e,p)=>{cur=mk(e);setTimeout(()=>cb(cur),30);return{user:cur}};
export const signInWithEmailAndPassword=async(a,e,p)=>{cur=mk(e);setTimeout(()=>cb(cur),30);return{user:cur}};
export const updateProfile=async()=>{};export const sendEmailVerification=async()=>{};export const signOut=async()=>{cur=null;cb(null)};
export const sendPasswordResetEmail=async()=>{};export class GoogleAuthProvider{};export const signInWithPopup=async()=>{};
export const EmailAuthProvider={credential:()=>({})};export const reauthenticateWithCredential=async()=>{};`;
const fakeFs = `const store={};const subs={};window.__store=store;
export const initializeFirestore=()=>({});export const persistentLocalCache=()=>({});export const persistentMultipleTabManager=()=>({});export const getFirestore=()=>({});
export const doc=(db,c,id)=>c+'/'+id;export const serverTimestamp=()=>0;
const emit=k=>(subs[k]||[]).forEach(f=>f());
window.__fsPush=(k,v)=>{store[k]=v;emit(k)};
export const onSnapshot=(k,o,f)=>{const run=()=>f({exists:()=>!!store[k],data:()=>store[k],metadata:{hasPendingWrites:false,fromCache:false}});(subs[k]=subs[k]||[]).push(run);setTimeout(run,20);return()=>{}};
export const setDoc=async(k,v)=>{store[k]=JSON.parse(JSON.stringify(v))};
export const deleteDoc=async k=>{delete store[k];emit(k)};`;

/* seed two weeks of progress for the "levels" scene */
function seed() {
  const k = Object.keys(window.__store)[0], cur = window.__store[k].state, kid = cur.kids[0];
  const d = n => { const x = new Date(); x.setDate(x.getDate() - n); const p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
  const log = cur.log.slice(); let i = 0;
  const plan = [['b1', 'habits', 10], ['b3', 'smart', 15], ['b4', 'morals', 15], ['b5', 'morals', 10], ['b6', 'social', 10]];
  for (let n = 1; n < 7; n++) plan.forEach(([t, c, p], j) => { if ((n + j) % 4) log.push({ id: 's' + i++, k: kid.id, t, d: d(n), day: d(n), s: 'a', p, c }); });
  const state = { ...cur, kids: [{ ...kid, xp: 1330, stars: 215, seen: 16 }], log };
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  window.__fsPush(k, { state });
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, locale: 'ar-SA' });
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => { const u = r.request().url();
    r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: u.includes('auth') ? fakeAuth : u.includes('firestore') ? fakeFs : fakeApp }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  await page.clock.install({ time: new Date('2026-12-10T17:30:00') });
  await page.goto('http://localhost:8790/stage.html');
  for (let i = 0; i < 20; i++) { await page.clock.runFor(200); await page.waitForTimeout(100); }
  await page.evaluate(() => document.fonts.ready);
  const app = page.frames().find(f => f.url().includes('/app/'));
  await app.evaluate(() => document.fonts.ready);
  await page.evaluate(tl => setTimeline(tl), JSON.parse(fs.readFileSync('timeline.json', 'utf8')));
  if (!(await app.$('.tabs'))) { console.log('auth screen missing'); }

  fs.rmSync('frames', { recursive: true, force: true }); fs.mkdirSync('frames');
  const stageRect = async sel => {
    const r = await app.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, sel);
    if (!r) return null;
    const f = await page.evaluate(() => { const q = document.getElementById('app').getBoundingClientRect(); return [q.left, q.top, q.width / 390]; });
    return [f[0] + r[0] * f[2], f[1] + r[1] * f[2]];
  };
  const resolve = async sel => {
    if (sel === '@math') return app.evaluate(() => {
      const m = document.querySelector('.eq').textContent.match(/(\d+)\s*(\S)\s*(\d+)/); const a = +m[1], c = +m[3], o = m[2];
      const ans = o === '+' ? a + c : o === '×' ? a * c : o === '÷' ? a / c : a - c;
      const i = [...document.querySelectorAll('.opt')].findIndex(b => +b.textContent === ans); return `.opt:nth-child(${i + 1})`; });
    if (sel === '@choice') return app.evaluate(best => {
      const i = [...document.querySelectorAll('.opt')].findIndex(b => best.includes(b.textContent.trim())); return `.opt:nth-child(${i + 1})`; }, BEST);
    return sel;
  };

  let fx = 270, fy = 700, from = [fx, fy], to = [fx, fy], moveA = 0, moveB = 0, pressT = -9;
  const pending = ACTIONS.map(a => ({ ...a }));
  const active = []; // running type/scroll actions
  const frames = Math.min(Math.ceil(TOTAL * FPS), MAX * FPS);
  const t1 = Date.now();
  for (let f = 0; f < frames; f++) {
    const t = f / FPS;
    if (f) await page.clock.runFor(1000 / FPS);
    // prepare taps 0.42 s ahead (finger travels), start other actions on time
    for (const a of pending) {
      if (a.done) continue;
      if (a.kind === 'tap' && !a.aimed && t >= a.T - .42) {
        a.sel = await resolve(a.args[0]);
        const p = await stageRect(a.sel);
        if (!p) { console.log('missing', a.args[0], 'at', t.toFixed(2)); a.done = true; continue; }
        from = [fx, fy]; to = p; moveA = t; moveB = a.T - .05; a.aimed = true;
      }
      if (a.kind === 'tap' && a.aimed && t >= a.T) {
        await app.evaluate(s => { const e = document.querySelector(s); if (!e) return; if (/^(INPUT|TEXTAREA)$/.test(e.tagName)) e.focus(); else e.click(); }, a.sel);
        pressT = t; a.done = true;
      }
      if (a.kind === 'seed' && t >= a.T) { await app.evaluate(seed); a.done = true; }
      if ((a.kind === 'type' || a.kind === 'scrollTo') && t >= a.T && !a.started) {
        a.started = true;
        if (a.kind === 'scrollTo') {
          const [target, off] = a.args;
          a.y0 = await app.evaluate(() => scrollY);
          a.y1 = typeof target === 'number' ? target : await app.evaluate(([s, o]) => { const e = document.querySelector(s); return e ? Math.max(0, e.getBoundingClientRect().top + scrollY - o) : scrollY; }, [target, off]);
        }
        active.push(a);
      }
    }
    for (const a of active.slice()) {
      const d = a.kind === 'type' ? a.args[2] : a.args[2];
      const p = d ? Math.min(1, (t - a.T) / d) : 1;
      if (a.kind === 'type') await app.evaluate(([s, txt, p]) => { const e = document.querySelector(s); if (e) { e.focus(); e.value = txt.slice(0, Math.round(txt.length * p)); } }, [a.args[0], a.args[1], p]);
      else { const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; await app.evaluate(y => scrollTo(0, y), a.y0 + (a.y1 - a.y0) * e); }
      if (p >= 1) { a.done = true; active.splice(active.indexOf(a), 1); }
    }
    // finger
    const aim = pending.find(a => a.kind === 'tap' && a.aimed && !a.done);
    if (aim && t < moveB) { const p = await stageRect(aim.sel); if (p) to = p; }
    const mp = moveB > moveA ? Math.min(1, Math.max(0, (t - moveA) / (moveB - moveA))) : 1;
    const me = mp < .5 ? 2 * mp * mp : 1 - Math.pow(-2 * mp + 2, 2) / 2;
    fx = from[0] + (to[0] - from[0]) * me; fy = from[1] + (to[1] - from[1]) * me;
    const near = Math.min(...pending.filter(a => a.kind === 'tap').map(a => Math.abs(t - a.T)));
    const vis = Math.max(0, Math.min(1, (0.75 - near) / .25));
    const press = t - pressT < .12, rip = (t - pressT) / .45;
    await page.evaluate(([t, x, y, v, pr, r]) => { renderAt(t); setFinger(x, y, v, pr, r); }, [t, fx, fy, vis, press, rip]);
    await page.screenshot({ path: `frames/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 });
    if (f % 150 === 0) console.log('frame', f, '/', frames, ((Date.now() - t1) / 1000).toFixed(0) + 's');
  }
  await b.close();
  console.log('done', frames, 'frames');
})();
