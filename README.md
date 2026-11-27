# Daily Ritual

Your skin, hair and health routine, one calm step at a time. A free, private, open-source app for iPhone and iPad, with an optional website that shows the same data.

- **Today:** morning, night and health routines plus your own (makeup, nails, spa night, shaving, hair, body care), slide to start, water, activity and type of day.
- **Sun:** today's UV, sunrise and sunset wherever you are, and a reminder to reapply sunscreen.
- **Skin:** check-ins with a live camera guide, scores over time, a timelapse, and a skin read that measures redness, tone, marks and shine on the device. Photos never leave it.
- **Shelf:** every product empties a little each time you use it, so you know what to restock. Scan a barcode to see what's in a product and cheaper picks; shop photos and buy links come from affiliate feeds through the server, never from the phone.
- **Progress:** streaks with shields, trends, a month view, a Glow report and 28-day programs.
- **Search:** steps, products, ingredients and settings, forgiving typos.
- **On-device AI:** ask Lune about your routine or get a weekly review from Apple Intelligence. Nothing is sent anywhere.
- **Apple Watch** app and watch face complications, **widgets**, **Siri** shortcuts in 11 languages and water in Apple Health.
- **Optional sync:** Sign in with Apple or Google to keep iPhone, iPad and the website in step.
- **Daily Ritual Plus** (optional, in-app purchase): extra themes and app icons, the Glow report and programs. Everything else is free.

Website: https://daily-ritual.fragrant-base-6293.workers.dev · [Privacy](https://daily-ritual.fragrant-base-6293.workers.dev/privacy)

## How it is built

| Folder | What |
| --- | --- |
| `src/app` | Screens (Expo Router, native tabs and stacks) |
| `src/logic` | Scheduling, scoring, streaks, progress and shelf maths. Plain TypeScript, shared with the website |
| `src/db` | Local SQLite database (everything works offline) |
| `src/sync` | Optional sync client: an outbox of changes, pushed and pulled in batches |
| `src/ai` | On-device AI features (Apple Intelligence), limited to skincare and the user's own routine |
| `src/widgets` | Home and lock screen widgets (`expo-widgets`) |
| `modules/` | Small native modules in Swift: subject lifting for product photos, Apple's on-device model, skin read, face scan, Watch link |
| `targets/` | Apple Watch app and watch face complications (SwiftUI, `@bacons/apple-targets`) |
| `plugins/` | Expo config plugins (Siri phrases in every language) |
| `scripts/` | Monthly product list build (Open Beauty Facts + shop feeds), translations, tests |
| `server/` | Accounts and sync API on Cloudflare Workers + D1. See [server/README.md](server/README.md) |
| `web/` | The website (Vite + React), served by the same Worker |

Expo SDK 58, React Native, TypeScript. No analytics, no ads, no API keys in the app.

## Run the app

You need a Mac with Xcode and Node.js.

```bash
npm install
```

```bash
npx expo run:ios
```

The first run builds a development app for the iOS Simulator. After that, `npx expo start --dev-client` reloads changes instantly.

To ship it under your own name, change `ios.bundleIdentifier`, `owner`, `extra.eas.projectId`, `updates.url` and the Google client ids in `app.json`, and the sync address in `src/sync/client.ts`.

## Run the server and website

See [server/README.md](server/README.md). Everything fits in Cloudflare's free plan.

## Privacy

Data lives on the device. Signing in is optional and only syncs the routine, log, scores and weigh-ins. Skin and product photos never leave the device. See the [privacy policy](https://daily-ritual.fragrant-base-6293.workers.dev/privacy).

## Credits

Fonts: [Urbanist](https://fonts.google.com/specimen/Urbanist) and [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), both under the SIL Open Font License.

## Licence

[MIT](LICENSE) © 2026 Soul Archive Ltd
