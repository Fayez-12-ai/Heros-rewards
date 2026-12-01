/* Thin wrapper around Firebase Auth + Firestore, loaded from Google's CDN only when configured. */
import { firebaseConfig } from "./firebase-config.js";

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
  if (googleOnly(u)) return fa.reauthenticateWithPopup(u, new fa.GoogleAuthProvider());
  return fa.reauthenticateWithCredential(u, fa.EmailAuthProvider.credential(u.email, pw));
}

export async function deleteAccount() {
  const u = auth.currentUser;
  await ff.deleteDoc(ff.doc(db, "families", u.uid));
  await u.delete();
}

export function watchFamily(uid, onData, onError) {
  return ff.onSnapshot(ff.doc(db, "families", uid), { includeMetadataChanges: true },
    s => onData(s.exists() ? s.data().state : null, s.metadata), onError);
}

export const saveFamily = (uid, state) =>
  ff.setDoc(ff.doc(db, "families", uid), { state, updatedAt: ff.serverTimestamp() });
