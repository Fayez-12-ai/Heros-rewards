// Needs the Firestore emulator (Java) and, in a separate folder: npm i firebase@10 firebase-tools@13 @firebase/rules-unit-testing@3
// Run there: npx firebase emulators:start --only firestore   then   node --test rules.test.mjs
import test, { after, before } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails as no, assertSucceeds as yes } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp as now, deleteField, Timestamp, collection, getDocs } from "firebase/firestore";
let env, me, other, anon; const H = "a".repeat(64), R = "b".repeat(64);
const home = x => ({ v: 3, lang: "ar", pinHash: "", games: { on: true, cap: 30 }, kids: {}, log: {}, ok: {}, off: {}, custom: {}, rewards: {}, redeem: {}, hidden: {}, legacy: 0, updatedAt: now(), ...x });
const up = (db, x) => updateDoc(doc(db, "homes/me"), { updatedAt: now(), ...x });
const seed = x => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "homes/me"), home({ pinHash: H, ...x })));
before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-rules", firestore: { host: "127.0.0.1", port: Number(process.env.FS_PORT || 8085), rules: readFileSync(process.env.RULES || "firestore.rules", "utf8") } });
  me = env.authenticatedContext("me").firestore(); other = env.authenticatedContext("other").firestore(); anon = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());
test("only the owner", async () => {
  await seed(); await yes(getDoc(doc(me, "homes/me")));
  for (const db of [other, anon]) { await no(getDoc(doc(db, "homes/me"))); await no(up(db, { lang: "en" })); await no(deleteDoc(doc(db, "homes/me"))); await no(setDoc(doc(db, "homes/me"), home())); await no(getDocs(collection(db, "homes"))); }
  await no(getDocs(collection(me, "homes"))); await no(setDoc(doc(me, "elsewhere/me"), { a: 1 }));
});
test("create and update are both checked", async () => {
  await env.clearFirestore(); await yes(setDoc(doc(me, "homes/me"), home())); await yes(up(me, { "kids.a": { name: "x", age: 5 }, "log.e": "a|b", "ok.e": 10 }));
  const big = Object.fromEntries(Array.from({ length: 61 }, (_, i) => ["k" + i, 1]));
  for (const bad of [{ admin: true }, { lang: "fr" }, { pinHash: "1234" }, { kids: [] }, { kids: big }, { games: { on: "yes", cap: 30 } }, { games: { on: true, cap: 9999 } }, { v: 4 }, { legacy: "x" }, { log: "x" }, { updatedAt: Timestamp.fromMillis(0) }]) {
    await no(up(me, bad)); await env.clearFirestore(); await no(setDoc(doc(me, "homes/me"), home(bad))); await yes(setDoc(doc(me, "homes/me"), home()));
  }
  await no(up(me, { kids: deleteField() })); await yes(deleteDoc(doc(me, "homes/me"))); await no(up(me, { lang: "en" }).catch(e => { throw Object.assign(e, { code: "permission-denied" }); }));
});
test("a requested PIN waits 24 hours on the server's clock", async () => {
  await seed(); await no(up(me, { pinReset: { hash: R, at: Timestamp.fromMillis(Date.now() - 9e7) } })); await yes(up(me, { pinReset: { hash: R, at: now() } }));
  await no(up(me, { pinHash: R, pinReset: deleteField() })); await no(up(me, { pinHash: R })); await yes(up(me, { lang: "en" }));
  await yes(up(me, { pinReset: deleteField() }));
  await seed({ pinReset: { hash: R, at: Timestamp.fromMillis(Date.now() - 23.9 * 36e5) } }); await no(up(me, { pinHash: R, pinReset: deleteField() }));
  await seed({ pinReset: { hash: R, at: Timestamp.fromMillis(Date.now() - 24.1 * 36e5) } }); await yes(up(me, { pinHash: R, pinReset: deleteField() }));
});
test("older app versions keep working on the old record", async () => {
  await yes(setDoc(doc(me, "families/me"), { state: { kids: [] }, updatedAt: now() })); await yes(getDoc(doc(me, "families/me")));
  await no(getDoc(doc(other, "families/me"))); await no(setDoc(doc(me, "families/me"), { state: {}, x: 1 })); await yes(deleteDoc(doc(me, "families/me")));
});
test("a large family fits Firestore's index limit", async () => {
  const log = {}, ok = {}; for (let k = 0; k < 6; k++) for (let d = 0; d < 46; d++) for (let x = 0; x < 15; x++) { const id = `kid${k}xxxxxx_b${x}_2026-11-${d}`; log[id] = `kid${k}xxxxxx|b${x}|2026-11-10|2026-11-10|15|smart`; ok[id] = 15; }
  await env.clearFirestore(); await yes(setDoc(doc(me, "homes/me"), home({ log, ok })));
});
