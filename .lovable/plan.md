# Native Mobile App (Android + iOS) — Parked for Later

Yes, this is possible. Capacitor (by Ionic) wraps the existing app as a real native Android and iOS app that can be published to Google Play and the Apple App Store, with full push notification support.

This plan is on hold until you have the local dev tools ready. Nothing will be changed in the project now.

## What we will do when you revisit

1. Add Capacitor to the project (Android + iOS platforms), app ID `app.lovable.p5d990ba6166f491abd1bb635584e3b15`, app name `nomadtest2014quran`, plus a hot-reload dev server entry pointing at the preview URL.
2. Local notifications: replace the current browser-based daily review reminder with true scheduled device notifications, so reminders fire even when the app is closed.
3. Server push (Firebase Cloud Messaging): register each device, store its push token against the user account, and send notifications from the backend for:
   - Social events: friend requests, league invites, quiz battle challenges, halaqa session started
   - Admin announcements broadcast from the admin page
4. Keep the existing web app fully working — the same codebase serves web, Android and iOS.

## What you will need on your side

- A free Firebase project (for Android push) and an Apple Developer account with APNs setup (for iOS push, $99/year).
- Android Studio for Android builds; a Mac with Xcode for iOS builds.
- Export the project to GitHub, then locally: `npm install`, `npx cap add android` / `npx cap add ios`, `npm run build`, `npx cap sync`, `npx cap run android` / `npx cap run ios`.

## Technical notes

- Packages: `@capacitor/core`, `@capacitor/cli` (dev), `@capacitor/android`, `@capacitor/ios`, `@capacitor/push-notifications`, `@capacitor/local-notifications`.
- New backend table `device_push_tokens` (user_id, token, platform) with RLS scoped to `auth.uid()` and grants for `authenticated` + `service_role`.
- New edge function `send-push` that reads tokens and calls FCM (and APNs via FCM) using a stored server key secret.
- Existing audio, offline caching and service worker behaviour stay untouched; the native shell loads the built web assets.
- iOS specifics to verify later: background audio mode for recitation playback and notification permission prompt timing.

Recommended reading when you start: Lovable's blog post on building native mobile apps with Capacitor.
