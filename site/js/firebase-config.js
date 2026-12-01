/* Paste your Firebase web app config here (Firebase console → Project settings → Your apps → Web app).
   These values are NOT secret: they identify the project. Security comes from the Firestore rules
   in firestore.rules, which let each signed-in family read and write only its own data.
   While apiKey is left as "YOUR_API_KEY", the site runs in demo mode only. */
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "",
  appId: ""
};
