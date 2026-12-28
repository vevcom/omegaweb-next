# Building a site's app

A site with an `app` in `sites.json` can be built as an app for iOS and Android, see
[Native apps](../architecture/native-app.md). It takes Xcode 27 or newer for the one and Android Studio for the other, and the packages
installed on your machine with `npm ci`.

1. Make the native projects in `native/` the app of one site, here Omega's:

   ```bash
   npm run app:configure -- OMEGAWEB
   ```

2. Open the project with `npx cap open ios` or `npx cap open android`, and run it from there.

Run the command again after every install of the packages, and after a change to `sites.json` or to what the site declares in
`src/lib/sites/siteDeclaration.ts`.

For push notifications in the Android app, put the `google-services.json` of its app in Firebase in `native/android/app/` first, see
[Push notifications](../architecture/native-app.md#push-notifications).

The app loads the site from its domain in `sites.json`. To build for another installation than your own, name its file:
`SITES_CONFIG=<path> npm run app:configure -- OMEGAWEB`.

## Against the dev server

With `sites.example.json` the app loads the site from the dev server, which must be running, see
[Development](development.md).

- **Android:** a phone or an emulator reaches it after `adb reverse tcp:3000 tcp:3000`.
- **iOS:** use the simulator, since a `localhost` address on an iPhone is the phone itself. It has not been tried, and iOS may refuse
  the address: it is on http, which `Info.plist` makes no exception for, and Capacitor's `cleartext` lets through on Android alone.

**For a site on http, do not commit what the command does to Android's files.** It changes the tracked `AndroidManifest.xml`
and adds `network_security_config.xml` beside its resources. Running it for a site on https takes both back.

Links to the site cannot be tried against the dev server. They open in the app only once the domain vouches for it over https, see
[Links to the site](../architecture/native-app.md#links-to-the-site).
