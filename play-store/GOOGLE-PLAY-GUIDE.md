# Publishing مكافآت الأبطال · Kids Rewards on Google Play

Package name (permanent, cannot change later): `io.github.fayez12ai.herosrewards`

## Files you need
| File | Use |
|---|---|
| `heros-rewards-1.0.0.aab` | The app. Upload it in a release. |
| `upload-key.jks` + `password.txt` | **Private. Keep safe, never share or upload to GitHub.** Needed to sign every future update. Save in Google Drive / iCloud. |
| `play-icon-512.png` | App icon (512×512) |
| `play-feature-graphic.png` | Feature graphic (1024×500) |
| `screenshots/*.png` | Phone screenshots (1080×1920) — upload all 5 |

---

## Step 1 — Create the app
Play Console → **Create app**
- App name: `مكافآت الأبطال - Kids Rewards`
- Default language: **Arabic – ar**
- App or game: **App** · Free or paid: **Free**
- Tick the declarations → **Create app**

## Step 2 — Store listing (Grow users → Store presence → Main store listing)

### Arabic (default)
**App name:** مكافآت الأبطال - Kids Rewards

**Short description (max 80):**
مهام يومية ومستويات ومكافآت تغرس العادات الحسنة والأخلاق في أطفالك

**Full description:**
```
مكافآت الأبطال تطبيق تربوي يساعد الوالدين على غرس العادات الحسنة والأخلاق الطيبة في أطفالهم من عمر 3 إلى 12 سنة، بطريقة ممتعة يحبها الأطفال.

⭐ مهام يومية مناسبة لعمر كل طفل: الصلاة، القراءة، ترتيب الغرفة، الصدق، مساعدة الأسرة وغيرها.
🎯 مهام جانبية أسبوعية بنقاط إضافية.
🏆 100 مستوى بألقاب مشجعة من «برعم» إلى «صاحب التاج».
🔥 سلسلة الأيام المتتالية لتحفيز الاستمرار.
🎁 متجر مكافآت يختار منه الطفل ما يحب: وقت إضافي، نزهة، كتاب جديد...
👨‍👩‍👧 قسم الوالدين محمي برمز سري: موافقة على المهام، نجوم فورية عند رؤية سلوك حسن، إضافة مهام ومكافآت خاصة، وتقرير أسبوعي حسب المجالات (أخلاق، ذكاء، اجتماعي، عادات).
💡 نصائح تربوية للوالدين.

🔒 خصوصيتكم أولًا: بيانات كل أسرة خاصة بحسابها فقط. لا إعلانات، ولا أدوات تتبع، ويمكنكم حذف الحساب وكل بياناته في أي وقت.

🌍 بالعربية والإنجليزية.
```

### English (Add translations → English (United States) – en-US)
**App name:** Kids Rewards - مكافآت الأبطال

**Short description:**
Daily missions, levels and rewards that build good habits and morals in kids

**Full description:**
```
Kids Rewards helps parents build good habits and strong morals in children aged 3 to 12, in a fun way kids love.

⭐ Age-appropriate daily missions: prayer, reading, tidying up, honesty, helping the family and more.
🎯 Weekly side quests for bonus points.
🏆 100 levels with encouraging ranks, from "Seedling" to "Crown Holder".
🔥 Day streaks that reward consistency.
🎁 A reward shop where children choose what they love: extra screen time, a park trip, a new book…
👨‍👩‍👧 A PIN-protected parents' area: approve missions, give instant bonus stars for good behaviour, add your own tasks and rewards, and see a weekly report by area (morals, smart, social, habits).
💡 Parenting tips.

🔒 Privacy first: each family's data belongs only to its account. No ads, no tracking, and you can delete your account and all its data at any time.

🌍 Arabic and English.
```

**Graphics:** upload the icon, feature graphic and 5 screenshots (same for both languages).
**Category:** Education (or Parenting). **Email:** your contact email. **Website:** https://fayez-12-ai.github.io/Heros-rewards/

## Step 3 — App content (Policy → App content). Answer each card:
- **Privacy policy:** `https://fayez-12-ai.github.io/Heros-rewards/privacy.html`
- **App access:** *All or some functionality is restricted* → add instructions:
  > Tap "Try the demo" (جرّب التطبيق) on the first screen — no account needed. Choose any 4-digit parents' PIN, e.g. 1234, then add a child. Or create a free account with any email.
- **Ads:** No, my app does not contain ads.
- **Content rating:** start questionnaire → category **All other app types** → answer **No** to everything (no violence, no user-to-user chat, no gambling, no purchases). Expected result: Everyone / PEGI 3.
- **Target audience and content:** select the age groups that truly use it: **5 and under, 6–8, 9–12, and 18 and over** (parents). This places the app under Google's **Families policy**, which this app already meets: no ads, no tracking/analytics SDKs, privacy policy, parent-controlled data. Answer "Does your app unintentionally appeal to children?" as appropriate — it intentionally includes children.
- **Data safety:**
  - Does your app collect or share user data? **Yes** (collect) · Is all data encrypted in transit? **Yes** · Can users request deletion? **Yes** (in-app: Parents → Account → Delete account; also by email).
  - Data types collected (all: *Collected*, *not shared*, *not optional* except name, purpose **App functionality** + **Account management**):
    - Personal info → **Name** (parent's optional name, child's first name/nickname)
    - Personal info → **Other info** (child's date of birth, to work out their age)
    - Personal info → **Email address**
    - Personal info → **User IDs**
    - App activity → **Other user-generated content** (tasks, points, rewards)
  - Data shared with third parties: **None** (Google Firebase is our service provider, which is not "sharing").
- **Government app:** No · **Financial features:** None · **Health:** None · **News:** No.

## Step 4 — Closed test (required for new personal accounts)
Test and release → Testing → **Closed testing** → Create track
1. **Testers:** create an email list with at least **12** Gmail addresses (friends/family with Android phones).
2. **Create new release** → *Play App Signing*: choose **Use Google-generated key** (default) → upload `heros-rewards-1.0.0.aab`
3. Release name `1.0.0`, release notes:
   ```
   <ar>الإصدار الأول من مكافآت الأبطال</ar>
   <en-US>First release of Kids Rewards</en-US>
   ```
4. Review → **Start rollout**. Send testers the opt-in link; they must keep it installed for **14 days**.

## Step 5 — ⚠️ Send Claude the App signing SHA-256 (important)
After the first upload: Test and release → **App integrity** → App signing → copy **"App signing key certificate – SHA-256 certificate fingerprint"**.
Claude adds it to `https://fayez-12-ai.github.io/.well-known/assetlinks.json`. Without it, the installed app shows a browser address bar at the top.

## Step 6 — Production
After 14 days with 12+ testers, Play Console unlocks **Apply for production**. Answer the short questionnaire, then create a Production release with the same .aab (or a newer one).

## Updating later
- Changes to the website go live in the app automatically — no new upload needed.
- Only changes to the Android shell (icon, name, colours) need a new .aab: bump `versionCode` in `android/app/build.gradle`, push, sign the new bundle with the same upload key.
