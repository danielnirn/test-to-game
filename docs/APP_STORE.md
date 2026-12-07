# Releasing to the Apple App Store

This branch (`app-store-ios`) contains the code changes Apple's review requires. The steps below need your own
accounts (Apple, Expo, Supabase), so they are done by hand.

## What changed in the code

| App Store rule | Change |
| --- | --- |
| 4.8 Login services: an app with Google login must also offer a privacy-friendly login | **Sign in with Apple** on the login screen (iPhone and iPad only), via `expo-apple-authentication` and Supabase `signInWithIdToken`. |
| 3.1.1 In-app purchase: digital content must be sold through Apple, and the app may not point to other ways to pay | On **iOS only**, the app shows no prices and no buy buttons; the shop screen redirects home. PayPal still works on Android and the web. Free games for feedback stay. See `canBuyPacks()` in `src/lib/packs.ts`. |
| 5.1.1(v) Account deletion: apps with account sign-up must let people delete their account in the app | **"מחיקת החשבון"** at the bottom of "המשחקים שלי", backed by the new `delete-account` edge function. Every table cascades from `auth.users`, so all of the parent's data goes with the account. |
| Permissions | The unused microphone permission is turned off (the app only picks images). |
| Export compliance | `ios.config.usesNonExemptEncryption: false`, so App Store Connect does not ask on every upload. |
| Build setup | `eas.json` with `preview` and `production` profiles, build numbers managed by EAS. |

## One-time setup

1. **Apple Developer Program**: enroll at developer.apple.com (yearly fee).
2. **Supabase: turn on Apple login.** Authentication → Sign In / Providers → Apple → enable, and put the app's
   bundle ID `com.testtogame.app` in **Client IDs**. For the native iPhone sign-in no secret key is needed.
   (If you also add "Sign in with Apple" to the web later, its Services ID must be the first Client ID.)
3. **Supabase: deploy the new function.**
   ```bash
   supabase functions deploy delete-account
   ```
4. **Expo: store the app's public keys for cloud builds.** Cloud builds do not read your git-ignored `.env.local`,
   so without this the App Store build opens in demo mode. Add both as plain-text (not secret) variables for the
   `production` and `preview` environments, either at expo.dev → your project → Environment variables, or:
   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://<project>.supabase.co --environment production --visibility plaintext
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <publishable key> --environment production --visibility plaintext
   ```
   Repeat both with `--environment preview` if you also make internal test builds with the `preview` profile.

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
- **App Privacy answers** to match the policy: contact info (email, name) and user content (photos, text,
  children's game results), used for app functionality only and linked to the account. No tracking, no ads.
- **Age rating** questionnaire. List the app under **Education**, aimed at parents. Choosing the **Kids** category
  brings much stricter rules.
- **Review notes and a test account.** Login is required, so give Apple an email + password account that has free
  games left, and explain how to create a game. Keep Supabase and the AI function running during review.
- **Screenshots** for iPhone, and for iPad too, because `supportsTablet` is on. Apple wants screenshots of the app
  in use, not only the login screen. (Set `supportsTablet` to `false` in `app.json` to skip iPad.)

## Not done yet (possible follow-ups)

- **Selling games on iPhone.** Currently iOS users can't buy more games. Selling there needs Apple in-app purchase
  (products in App Store Connect plus server-side receipt checks), and Apple takes its commission.
- **Revoking Apple tokens on account deletion.** Apple asks apps with Sign in with Apple to revoke the user's
  Apple token when the account is deleted. That needs a Sign in with Apple key (.p8) stored as a Supabase secret.
  Deletion itself already works without it.
