/* Thin wrapper around Firebase Auth + Firestore, loaded from Google's CDN only when configured. */
import { firebaseConfig } from "./firebase-config.js";
import { DEL, NOW } from "./store.js";

export const configured = !!(firebaseConfig && firebaseConfig.apiKey && !/^YOUR/.test(firebaseConfig.apiKey));
const BASE = "https://www.gstatic.com/firebasejs/10.12.2/";
let fa, ff, auth, db;

export async function init() {
  if (!configured) return false;
  const [app, a, f] = await Promise.all([
    import(BASE + "firebase-app.js"), import(BASE + "firebase-auth.js"), import(BASE + "firebase-firestore.js")
  ]);
  fa = a; ff = f;
  const inst = app.initializeApp(firebaseConfig);
  auth = a.getAuth(inst);
  try {
    db = f.initializeFirestore(inst, {
      ignoreUndefinedProperties: true,
      localCache: f.persistentLocalCache({ tabManager: f.persistentMultipleTabManager() })
    });
  } catch (e) { db = f.getFirestore(inst); }
  return true;
}

export const onAuth = cb => fa.onAuthStateChanged(auth, cb);

export async function signUp(name, email, pw, lang) {
  auth.languageCode = lang;
  const cred = await fa.createUserWithEmailAndPassword(auth, email, pw);
  if (name) { try { await fa.updateProfile(cred.user, { displayName: name }); } catch (e) {} }
  try { await fa.sendEmailVerification(cred.user); } catch (e) {}
  return cred.user;
}

export const signIn = (email, pw) => fa.signInWithEmailAndPassword(auth, email, pw);

export async function google(lang) {
  auth.languageCode = lang;
  const p = new fa.GoogleAuthProvider();
  try { return await fa.signInWithPopup(auth, p); }
  catch (e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")
      return fa.signInWithRedirect(auth, p);
    throw e;
  }
}

export function resetPassword(email, lang) { auth.languageCode = lang; return fa.sendPasswordResetEmail(auth, email); }
export const signOut = () => fa.signOut(auth);

/* True when the account can only sign in with Google (no password to ask for). */
export const googleOnly = u => !!u && !u.demo && u.providerData.some(p => p.providerId === "google.com")
  && !u.providerData.some(p => p.providerId === "password");

export function reauth(pw) {
  const u = auth.currentUser;
  if (googleOnly(u)) { const p = new fa.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return fa.reauthenticateWithPopup(u, p); }
  return fa.reauthenticateWithCredential(u, fa.EmailAuthProvider.credential(u.email, pw));
}

/* families/{uid} is the old single record: read once to move the data over, then left untouched as a backup.
   homes/{uid} is where everything lives now (see store.js). */
const oldRef = uid => ff.doc(db, "families", uid), homeRef = uid => ff.doc(db, "homes", uid);
const ms = t => t && t.toMillis ? t.toMillis() : 0;
function plain(d) {                              // Firestore data -> plain data (times become numbers)
  if (d && d.pinReset) d.pinReset = { ...d.pinReset, at: ms(d.pinReset.at) || Date.now() };
  return d;
}
const cloud = v => v === DEL ? ff.deleteField() : v === NOW ? ff.serverTimestamp()
  : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cloud(x)])) : v;
const args = ops => [...ops.flatMap(([path, v]) => [new ff.FieldPath(...path), cloud(v)]), "updatedAt", ff.serverTimestamp()];

export async function deleteAccount() {
  const u = auth.currentUser, b = ff.writeBatch(db);
  b.delete(homeRef(u.uid)); b.delete(oldRef(u.uid));
  await b.commit();
  await u.delete();
}

export const watchFamily = (uid, onData, onError) => ff.onSnapshot(homeRef(uid), { includeMetadataChanges: true },
  s => onData(s.exists() ? plain(s.data()) : null, s.metadata), onError);

/* Writes only the named fields. Fails (instead of recreating) when the account's data was deleted. */
export const change = (uid, ops) => ff.updateDoc(homeRef(uid), ...args(ops));

/* Reads the server copy and applies what `plan(home, old, oldTime)` returns: {create} or {ops}. Runs online only, exactly once. */
export async function settle(uid, plan) {
  // Let anything still queued by the old app reach the old record first.
  await Promise.race([ff.waitForPendingWrites(db), new Promise(r => setTimeout(r, 4000))]);
  return ff.runTransaction(db, async tx => {
    const home = await tx.get(homeRef(uid)), old = await tx.get(oldRef(uid)), o = old.exists() ? old.data() : null;
    const p = plan(home.exists() ? plain(home.data()) : null, o && o.state, o ? ms(o.updatedAt) : 0);
    if (p && p.create) tx.set(homeRef(uid), { ...p.create, updatedAt: ff.serverTimestamp() });
    else if (p && p.ops.length) tx.update(homeRef(uid), ...args(p.ops));
  });
}
