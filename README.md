# مكافآت الأبطال · Kids Rewards

A bilingual (Arabic / English) installable web app (PWA) that helps parents build good habits and morals in children aged 3–12: daily missions, side quests, levels 1–100, streaks, a reward shop, and a PIN-protected parents' area.

- **Accounts:** email + password sign-up/sign-in, password reset, Google sign-in (Firebase Authentication).
- **Private data:** each family's data lives in `families/{uid}` in Firestore and only that account can read or write it (`firestore.rules`).
- **Parents' PIN:** 4 digits, stored only as a SHA-256 hash; 5 wrong tries lock it for 60 s; forgot PIN → confirm account password.
- **Installable + offline:** manifest, icons, service worker; Firestore keeps working offline and syncs later.
- **Store-ready basics:** privacy policy page (`site/privacy.html`) and in-app account deletion.
- **Demo mode:** try it with no account; data stays on the device.

```
site/                 ← everything that is published
  index.html  styles.css  privacy.html  manifest.webmanifest  sw.js
  js/main.js          app logic and screens
  js/content.js       all Arabic/English text, tasks, rewards
  js/backend.js       Firebase wrapper
  js/firebase-config.js  ← paste your Firebase config here
  icons/
firestore.rules       ← paste into Firebase console
.github/workflows/pages.yml  ← auto-deploys site/ to GitHub Pages
```

## One-time setup (about 15 minutes)

### 1. Firebase (free "Spark" plan)
1. Go to <https://console.firebase.google.com> → **Add project** (Google Analytics not needed).
2. **Build → Authentication → Get started** → enable **Email/Password** and **Google**.
3. **Build → Firestore Database → Create database** → production mode → pick a region near your users (e.g. `europe-west` or `me-central2`).
4. **Firestore → Rules** → replace everything with the contents of `firestore.rules` → **Publish**.
5. **Project settings (⚙) → Your apps → Web (</>)** → register an app → copy the `firebaseConfig` values into `site/js/firebase-config.js`.
6. **Authentication → Settings → Authorized domains** → add `YOUR-GITHUB-USERNAME.github.io` (and your custom domain later).

The values in `firebase-config.js` are public identifiers, not secrets — safe to commit. Security comes from the rules.

### 2. GitHub Pages
1. Push this repo to GitHub.
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` publishes the site to `https://YOUR-USERNAME.github.io/REPO-NAME/`.

### 3. Before sharing publicly
- When you publish changes, bump `VERSION` in `site/sw.js` (e.g. `kr-v2`) so installed apps update.

### 4. Optional: your own domain
Buy a domain, then **Settings → Pages → Custom domain**, and add the domain to Firebase **Authorized domains**.

## Installing on a phone
- **Android (Chrome):** open the site → “Install app” button (or menu → Install).
- **iPhone (Safari):** Share → **Add to Home Screen**. Email sign-in is the most reliable inside the installed iPhone app.

## Later: App Store / Google Play
- **Google Play:** wrap the PWA as a Trusted Web Activity with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) or [PWABuilder](https://www.pwabuilder.com).
- **Apple App Store:** wrap with [Capacitor](https://capacitorjs.com); Apple requires Sign in with Apple when Google sign-in is offered, and an in-app account deletion (already included).
- Both stores ask for the privacy policy URL (`/privacy.html`) and, for apps aimed at families, a Families / Kids category declaration.

## Run locally
```
cd site && python3 -m http.server 8000   # open http://localhost:8000
```
