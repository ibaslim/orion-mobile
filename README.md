# Orion Intelligence Mobile

The mobile app for Orion Intelligence, for iOS and Android. It is built with [Expo](https://expo.dev) (SDK 58), [Expo Router](https://docs.expo.dev/router/introduction/) and Tailwind via Uniwind, styled to match the Orion web app.

What the app should do, phase by phase, is in [`Orion_Intelligence_Mobile_App_Spec.md`](Orion_Intelligence_Mobile_App_Spec.md).

## Progress

| Phase (spec §2) | Status |
|---|---|
| **1. Authentication & session** | Done, apart from generating a recovery key |
| **2. Main screen & global search** | Navigation shell done; Home and search not started |
| **3. Role-based segregation** | Partly: crawler is blocked from signing in; account settings are gated by role |
| **4. License-based segregation** | Not started |
| **5. General Intelligence** | Reports list, search, filters and report detail done; entity filters, sorting, export, related reports and comments not started |
| **6+. Remaining modules** | Data Breach: list, search, filters and report detail done, leak screenshot not started. Marketplace: list, search, filters and report detail done. Compromise Monitoring: sections, list, search, filters and report detail done, takedown requests and typosquatting scan not started. Social: platform sections, list, search, filters and report detail done, thread screenshot not started. Others not started |

### Sign-in and session (spec §3.1–3.7)

- Login, with 2FA when the account has it on, and demo login.
- Signup, email verification (with resend), forgot / reset password, and account recovery with a recovery key.
- The session is restored at launch and refreshed before the 30-minute token expires, and again when the app returns to the foreground. Only a 401/403 signs the user out: being offline or a server error never does. Tokens are kept in the Keychain / Keystore (in memory on the web).
- Form errors from the server appear under the matching field; rate limits lock the form with a countdown.
- The auth screens share an animated network background. It pauses while an input is focused and the keyboard opens, so the keyboard isn't slowed, then resumes.
- The 6-digit code field takes typed digits, one-time-code autofill, and a **Paste code** button that accepts codes such as `123 456`.

### Signed-in app

- Five tabs in a floating tab bar: Home, Intelligence, Vault, Notifications and Account. Intelligence, Vault and Notifications are placeholders for now.
- **Account tab:**
  - **Profile card:** username, role, status, verification date and licences.
  - **Account & security** (spec §3.8–3.10):

    | Setting | Endpoint | Roles |
    |---|---|---|
    | Update password | `POST /api/update/current/user` | admin, member, analyst, demo |
    | 2FA: turn on (password, then scan the QR code or open the authenticator link, then a code) or off (password, then a confirmation) | `POST /api/update/current/user` | admin, member, analyst |
    | Delete account (password, then a confirmation) | `POST /api/account/delete` | member, analyst |
    | Recovery key | Not wired: its endpoint isn't in the spec | |

    The session payload doesn't say whether 2FA is on, so the app works it out at sign-in (a 2FA challenge means on) and updates it when 2FA is turned on or off here. When it isn't known, it shows as "Not enabled" until the next sign-in.
  - **Preferences:** theme (light, dark or system, saved on the device and applied before the first screen draws) and profile visibility. Profile visibility is saved on the device only, until there is an endpoint for it.
  - **About:** app version, Terms of Service and Privacy Policy.
  - **Sign out**, after a confirmation.
- **Legal pages:** Terms of Service and Privacy Policy at `/legal/terms` and `/legal/privacy`, reachable signed in or out and linked from every sign-in screen. The text is copied from orionintelligence.org into `src/content/legal.ts`; when the website's "Updated" date changes, copy the new text there too.

### Android

- The yellow autofill highlight on fields is removed (`plugins/with-android-autofill-highlight.js`).
- Builds are arm64-v8a only (see [Building an Android APK](#building-an-android-apk)).

### Next

- Phase 2: Home with the unified search bar (`/api/search/consolidated`, `/suggest`, `/autocomplete`).
- The app version on the Account tab is typed in `src/app/(app)/(tabs)/account.tsx`; it should be read from the build instead.
- The Privacy Policy covers the website and platform but not the mobile app itself; it needs a mobile section before store submission.

## Requirements

- Node.js and npm
- For Android builds: Android Studio with the Android SDK, and **CMake 3.31 or newer** (SDK Manager > SDK Tools > CMake). The default CMake 3.22.1 fails on Windows with `ninja: error: mkdir(...)`.
- For iOS builds: a Mac with Xcode, or [EAS Build](https://docs.expo.dev/build/introduction/)

## Getting started

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from the example and set the backend URL:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Required | Description |
   |---|---|---|
   | `EXPO_PUBLIC_API_URL` | Yes | Backend origin, without a trailing slash or `/api`. Android emulator: `http://10.0.2.2:<port>`. Physical device: your computer's LAN IP. |
   | `EXPO_PUBLIC_API_TIMEOUT_MS` | No | Per-request timeout in milliseconds. Default `20000`. |

   The app stops at launch with an error if `EXPO_PUBLIC_API_URL` is missing. These values are built into the app in plain text, so never put secrets here. Restart Metro after changing them.

3. Start the dev server:

   ```bash
   npx expo start
   ```

The app uses native modules that Expo Go doesn't include (`react-native-keyboard-controller`), so run it in a [development build](https://docs.expo.dev/develop/development-builds/introduction/): `npm run android` or `npm run ios` builds one and installs it.

## Scripts

| Command | What it does |
|---|---|
| `npx expo start` | Start the dev server |
| `npm run android` / `npm run ios` | Build and run a development build (`expo run:*`) |
| `npm run web` | Start the dev server for the web |
| `npm run lint` | Lint with eslint-config-expo |
| `npx tsc --noEmit` | Typecheck |
| `npm run brand-assets` | Regenerate every icon, splash and favicon from the logo |
| `npx expo-doctor` | Check dependencies and config |

## Building an Android APK

The `android/` folder is generated ([Continuous Native Generation](https://docs.expo.dev/workflow/continuous-native-generation/)) and gitignored. Configure native settings in `app.json` and the config plugins in `plugins/`, never in `android/`.

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleDebug      # android/app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease    # android/app/build/outputs/apk/release/app-release.apk
```

- **Debug APK:** loads its JavaScript from the dev server, so run `npx expo start` and keep the phone on the same network.
- **Release APK:** contains the JavaScript and runs on its own. `EXPO_PUBLIC_*` values are read from `.env.local` at build time. It is signed with the template's debug key, so it can be installed for testing but not uploaded to the Play Store.
- **arm64 only:** builds include only the `arm64-v8a` architecture (see `plugins/with-android-abi.js`), which every current Android phone uses. The APK won't install on x86/x86_64 emulators or 32-bit phones. For a one-off build for an emulator, add `-PreactNativeArchitectures=x86_64` to the Gradle command.

## Project structure

```
src/
  app/          Screens and layouts (Expo Router: every file is a route)
  components/   Shared components. ui/ holds the base fields and dialogs, form/ the React Hook Form
                wrappers, account/, auth/, legal/ and navigation/ the pieces of those screens
  config/       Typed, validated environment variables
  constants/    API endpoints, timings, roles, storage keys, icons, tabs, themes
  content/      Text kept in the app: the Terms of Service and Privacy Policy
  hooks/        useSession, useApiForm, the navigation theme, keyboard helpers
  lib/          Secure storage (Keychain / Keystore) and plain settings files
  schemas/      Zod schemas for forms
  services/     API client, session and token refresh, auth, account settings, theme and search
  types/        Shared TypeScript types
  utils/        JWT decoding, server form errors
  global.css    Tailwind entry and design tokens
assets/brand/   The logo: the source of every app icon and splash image
plugins/        Expo config plugins (brand assets, Android build env, Android ABI, autofill highlight)
scripts/        Brand asset generator
```

## Branding

`assets/brand/logo.png` is the only brand source. Every icon, splash image and favicon in `assets/images/` is generated from it on prebuild, or with `npm run brand-assets`. Don't edit the files in `assets/images/` by hand.
