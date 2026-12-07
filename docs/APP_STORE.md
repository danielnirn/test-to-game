# Releasing to the Apple App Store

This branch (`app-store-ios`) contains the code changes Apple's review requires. The steps below need your own
accounts (Apple, Expo, Supabase), so they are done by hand.

## What changed in the code

| App Store rule | Change |
| --- | --- |
| 4.8 Login services: an app with Google login must also offer a privacy-friendly login | **Sign in with Apple** on the login screen (iPhone and iPad only), via `expo-apple-authentication` and Supabase `signInWithIdToken`. |
| 3.1.1 In-app purchase: digital content must be sold through Apple, and the app may not point to other ways to pay | On **iOS**, the shop sells the same 4 packs as **Apple in-app purchases** (consumables), at the prices set in App Store Connect, and never mentions PayPal. The new `apple-purchase` function asks Apple for each transaction, checks it belongs to this parent, and credits it once; the app finishes the transaction only after that, so an interrupted purchase is credited on the next launch. PayPal still works on Android and the web. See `src/lib/applePurchases.ts` and `paysWithApple()` in `src/lib/packs.ts`. |
| 5.1.1(v) Account deletion: apps with account sign-up must let people delete their account in the app | **"מחיקת החשבון"** at the bottom of "המשחקים שלי", backed by the new `delete-account` edge function. Every table cascades from `auth.users`, so all of the parent's data goes with the account. |
| 5.1.2(i) Third-party AI: tell people what is sent to an AI service and to whom, and get permission first | A one-time **consent sheet** on "משחק חדש" before anything is sent: what (text, grade, photos), to whom (Anthropic's Claude) and why. Nothing is sent without it; it can be withdrawn at the bottom of "המשחקים שלי". Demo mode never asks, since it sends nothing. See `src/lib/aiConsent.ts` and `src/components/AiConsentSheet.tsx`. |
| 1.2 User-generated content: report content, block users, publish contact details | In the library, **"מידע נוסף" → "דיווח על המשחק"** (with a reason) or **"הסתרת המשחקים של ההורה הזה"**. Either hides it for that parent at once. After 3 reports the database takes the game out of the library and the owner cannot republish it. New games are private until the parent publishes them. Contact details are on `/support` and `/privacy`. Migration `0011_reports_and_blocks.sql`. |
| Support URL | A public **help page** at `/support` (contact, how-to, reporting, account deletion). It never mentions buying, since iOS shows it too. |
| Permissions | The unused microphone permission is turned off (the app only picks images). |
| Export compliance | `ios.config.usesNonExemptEncryption: false`, so App Store Connect does not ask on every upload. |
| Build setup | `eas.json` with `preview` and `production` profiles, build numbers managed by EAS. |

## One-time setup

1. **Apple Developer Program**: enroll at developer.apple.com (yearly fee).
2. **Supabase: turn on Apple login.** Authentication → Sign In / Providers → Apple → enable, and put the app's
   bundle ID `com.testtogame.app` in **Client IDs**. For the native iPhone sign-in no secret key is needed.
   (If you also add "Sign in with Apple" to the web later, its Services ID must be the first Client ID.)
3. **Supabase (all on the website, no terminal):**
   - **New tables for reports:** SQL Editor → New query → paste the whole of
     `supabase/migrations/0011_reports_and_blocks.sql` → Run. It should finish with "Success. No rows returned".
   - **`delete-account` function:** Edge Functions → Deploy a new function → Via Editor → name it exactly
     `delete-account` → replace the sample code with `supabase/functions/delete-account/index.ts` → Deploy.
   - **New games start private:** Edge Functions → `generate-game` → Code → find `is_public: true` (in the
     `.insert(...)` line that saves a new game) → change it to `is_public: false` → Deploy.
4. **Expo: store the app's public keys for cloud builds.** Cloud builds do not read your git-ignored `.env.local`,
   so without this the App Store build opens in demo mode. Add both as plain-text (not secret) variables for the
   `production` and `preview` environments, either at expo.dev → your project → Environment variables, or:
   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://<project>.supabase.co --environment production --visibility plaintext
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <publishable key> --environment production --visibility plaintext
   ```
   Repeat both with `--environment preview` if you also make internal test builds with the `preview` profile.

## Selling game packs on iPhone (one-time setup)

Everything here is on the App Store Connect and Supabase websites.

1. **Paid Apps Agreement** (needs the Account Holder): App Store Connect → **Business** → sign the Paid Apps
   Agreement, then fill in bank and tax details. Until it is **Active**, Apple shows no products, not even in tests.
2. **Create the 4 products**: your app → **Monetization → In-App Purchases** → **+** → type **Consumable**.
   The Product IDs must be exactly these (they are in the code):

   | Product ID | Games | Suggested price (PayPal price today) |
   | --- | --- | --- |
   | `com.testtogame.app.games5` | 5 | ₪9.90 (₪9) |
   | `com.testtogame.app.games15` | 15 | ₪19.90 (₪19) |
   | `com.testtogame.app.games30` | 30 | ₪32.90 (₪32) |
   | `com.testtogame.app.games60` | 60 | ₪59.90 (₪59) |

   For each one: pick a price, add a Hebrew display name and description (e.g. "5 משחקים" / "5 משחקים חדשים
   ליצירה מכל חומר לימודי"), and upload a review screenshot of the shop screen. The app shows whatever price you
   set here, in each parent's own currency. Apple keeps 15% if you join the App Store Small Business Program.
3. **In-App Purchase key**: **Users and Access → Integrations → In-App Purchase** → generate a key → download the
   `.p8` file (Apple lets you download it only once) and note the **Key ID** and the **Issuer ID** shown on that page.
4. **Supabase secrets**: Edge Functions → **Secrets** → add
   `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_ID`, and `APPLE_IAP_PRIVATE_KEY` (open the `.p8` file in a text editor and
   paste all of it, including the BEGIN and END lines).
5. **Deploy the function**: Edge Functions → Deploy a new function → Via Editor → name it exactly `apple-purchase` →
   paste `supabase/functions/apple-purchase/index.ts` → Deploy.
6. **Test it**: buy a pack in a TestFlight build. Purchases there run in Apple's test environment and are not
   charged; the games should appear right away, and a row `apple:<number>` appears in the `purchases` table.
7. **Submit the products with the app**: your first in-app purchases must be submitted together with an app
   version, so on the version page add all 4 products under "In-App Purchases and Subscriptions" before submitting.

## Build and submit

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios
```

The upload lands in TestFlight first. Try it on an iPhone there, then submit it for review from App Store Connect.

## App Store Connect checklist

- **Privacy policy URL** (required): `https://hatzilu.app/privacy`, once this branch is deployed to the website.
  The text lives in `src/lib/privacyPolicy.ts`; the page opens without signing in.
- **Support URL** (required): `https://hatzilu.app/support`. The text lives in `src/lib/supportPage.ts`.
- **App Privacy answers** to match the policy: contact info (email, name) and user content (photos, text,
  children's game results), used for app functionality only and linked to the account. No tracking, no ads.
- **Age rating** questionnaire. List the app under **Education**, aimed at parents. Choosing the **Kids** category
  brings much stricter rules. Answer that the app has user-generated content (the shared library) and
  AI-generated content.
- **Review notes and a test account.** Login is required, so give Apple an email + password account that has free
  games left. Keep Supabase and the AI function running during review. Reviewers sometimes miss consent and report
  screens, so point to them. Notes to paste (fill in the account):

  > Sign in with the test account: EMAIL / PASSWORD (or with Sign in with Apple).
  > To create a game: open the "משחק חדש" tab, type a topic such as "לוח הכפל" and tap send. Before the first
  > request, a consent sheet explains that the text and photos are sent to Anthropic's Claude (a third-party AI)
  > to build the game, and asks for permission. Nothing is sent without it. Withdraw it at the bottom of
  > "המשחקים שלי" ("ביטול ההסכמה לשליחה לבינה מלאכותית").
  > Shared content: in the "מאגר מוכן" tab, tap "מידע נוסף" on a game made by another parent to report it
  > ("דיווח על המשחק") or hide all of that parent's games ("הסתרת המשחקים של ההורה הזה"). Reports are reviewed
  > within 24 hours; 3 reports remove a game automatically. Contact: hatzilu.app@gmail.com.
  > Account deletion: "המשחקים שלי" → scroll down → "מחיקת החשבון".
  > Extra games are sold as consumable in-app purchases (4 packs) in the shop: tap "עוד משחקים" on "משחק חדש".

  Report and hide links appear only on games made by other parents, so make sure the library has at least one
  game published by a different account before review.
- **Checking reports.** You promised reviewers (and the help page promises parents) to look at reports within
  24 hours. New reports are in Supabase → Table Editor → `test_reports`. To delete a bad game, delete its row in
  `tests`. To let a wrongly removed game back, set its `removed_by_reports` to false.
- **Screenshots** for iPhone, and for iPad too, because `supportsTablet` is on. Apple wants screenshots of the app
  in use, not only the login screen. (Set `supportsTablet` to `false` in `app.json` to skip iPad.)

## Not done yet (possible follow-ups)

- **Revoking Apple tokens on account deletion.** Apple asks apps with Sign in with Apple to revoke the user's
  Apple token when the account is deleted. That needs a Sign in with Apple key (.p8) stored as a Supabase secret.
  Deletion itself already works without it.
