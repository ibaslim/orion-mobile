# Orion Intelligence Mobile

The iOS and Android companion to the Orion Intelligence web app. It lets security analysts search threat intelligence (leaked credentials, data breaches, marketplaces, social posts, exploits, threat actors, malware and compromised sites) and read full reports from their phone.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Requirements](#requirements)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Building an Android APK](#building-an-android-apk)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Branding](#branding)

## Features

- **Search:** IOC search looks up domains, emails, usernames, IP addresses, card BINs and phone numbers in stealer logs, and detects which one was typed. Deep Search covers every intelligence module at once. Both have suggestions and filters, and IOC search has a query builder. Each has its own tab, Search and IOC. Home shows how much is indexed, a world map of the countries the latest records name, and how both change; its side menu opens the modules.
- **Intelligence modules:** General Intelligence, Data Breach, Marketplace, Compromise Monitoring, Social, Exploit, Actors & Malware, News Feed, and Stealerlogs, each with its own search and filters.
- **Geo Fencing:** a world map of power plants, airports, ports, military and industrial sites, with filters by type, a search by name and details, live planes and ships, and threat intel placed on the cities it names.
- **CTI Graph:** how reports and what they mention (domains, IP addresses, actors, countries) are linked, by category, by search, or around one report.
- **Entity Lookup:** Wanted List (people and companies on sanctions and wanted lists), Software Scanner (where cracked or repackaged copies of a program are offered), Lookalike Scanner (registered domains spelled like yours, and which copy your website), DKIM Checker (a domain's DKIM, SPF and DMARC records, or what an email's headers say about it), Text Analysis (whether a message looks like spam, and whether its links are harmful) and Crypto Scanner (a Bitcoin wallet's or transaction's activity, and whether the wallet is sanctioned). Each has its details and an export.
- **Reports:** the full record behind a result, with its metadata, formatted raw JSON, and copy, open and share actions. Reports can be exported as PDF, JSON (STIX) or CSV, and summarized with AI.
- **Authentication:** login with two-factor authentication, signup, email verification, password reset and account recovery. Users whose company runs Orion on its own domain choose it from the sign-in screen, which always shows the address in use.
- **Account:** password, two-factor authentication and account deletion, plus a light, dark or system theme.
- **Access control:** modules follow the user's licences, and account settings follow the user's role.

## Tech stack

| Area | Technology |
|---|---|
| Framework | [Expo](https://expo.dev) SDK 58, React Native, TypeScript |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) |
| Styling | Tailwind CSS v4 via [Uniwind](https://uniwind.dev) |
| Forms and validation | React Hook Form, Zod |
| Animation | React Native Reanimated |
| Maps | [MapLibre](https://maplibre.org) with [OpenFreeMap](https://openfreemap.org) |
| Secure storage | Expo SecureStore (Keychain / Keystore) |

## Requirements

- Node.js 22.13 or newer (an LTS release is recommended) and npm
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
   | `EXPO_PUBLIC_API_TIMEOUT_MS` | No | Per-request timeout in milliseconds. Default `180000` (3 minutes). |

   The app stops at launch with an error if `EXPO_PUBLIC_API_URL` is missing. These values are built into the app in plain text, so never put secrets here. Restart Metro after changing them.

3. Start the dev server:

   ```bash
   npx expo start
   ```

The app uses native modules that Expo Go doesn't include (`react-native-keyboard-controller`), and needs a new build after a native module is added (`@maplibre/maplibre-react-native` is the latest), so run it in a [development build](https://docs.expo.dev/develop/development-builds/introduction/): `npm run android` or `npm run ios` builds one and installs it.

## Scripts

| Command | What it does |
|---|---|
| `npx expo start` | Start the dev server |
| `npm run android` / `npm run ios` | Build and run a development build (`expo run:*`) |
| `npm run web` | Start the dev server for the web |
| `npm run lint` | Lint with eslint-config-expo |
| `npx tsc --noEmit` | Typecheck |
| `npm run brand-assets` | Regenerate every icon, splash and favicon from the logo |
| `npm run check:access` | Check the role and licence rules against the access matrix |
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
  components/   UI components: ui/ holds the base components, form/ the form fields, and the other
                folders the parts of each feature (search, module, report, account, auth, ...)
  config/       Typed, validated environment variables
  constants/    API endpoints, modules, filters, roles, icons and storage keys
  content/      Terms of Service and Privacy Policy text
  hooks/        Session, search, form and theme hooks
  lib/          Secure storage and plain settings files
  schemas/      Zod schemas for forms
  services/     API client, session, and the calls for each feature
  types/        Shared TypeScript types
  utils/        Data mapping, formatting and parsing helpers
  global.css    Tailwind entry and design tokens
assets/         Logo, generated icons and splash images, backgrounds
plugins/        Expo config plugins (brand assets and Android build settings)
scripts/        Brand asset generator and the access rules check
```

Import with the path aliases `@/` (`src/`) and `@/assets/` (`assets/`), not relative `../` paths.

## Architecture

- **Routing:** signed-in screens live in `src/app/(app)` and sign-in screens in `src/app/(auth)`. The root layout shows one group or the other depending on the session.
- **API client:** all requests go through `src/services/api`, which adds the access token, handles timeouts and retries, and turns every failure into a typed `ApiError`. Endpoint paths are defined in `src/constants/endpoints.ts`.
- **Session:** access tokens are kept in the Keychain or Keystore (in memory on the web) and refreshed before they expire. Network and server errors don't sign the user out.
- **Intelligence modules:** these screens share one component, `src/components/module/module-screen.tsx`, and are configured in `src/constants/report-modules.ts`.
- **Forms:** forms use the `useApiForm` hook with a Zod schema. Validation errors from the server appear under the matching field.
- **Theming:** colours are semantic tokens in `src/global.css`, each with a light and a dark value.
- **Legal text:** `src/content/legal.ts` mirrors the Terms of Service and Privacy Policy on orionintelligence.org and must be updated when they change.

## Branding

`assets/brand/logo.png` is the only brand source. Every icon, splash image and favicon in `assets/images/` is generated from it on prebuild, or with `npm run brand-assets`. Don't edit the files in `assets/images/` by hand.
