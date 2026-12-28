# Native apps

A site can ship as an app in the App Store and on Google Play. Which sites do, and as what, is the `app` of the site's main
domain in `sites.json`. What it may hold is `siteAppSchema` in `src/lib/sites/domainConfig.ts`, and `DomainContext.hostApp`
reads it for the domain a request came to. No site needs one, and a site without an `app` is only a site.

The app is a web view that loads the site from its main domain, since the pages are rendered on the server and cannot be packed
into the app. So its pages are the site's own, and a deploy of the site reaches the installed apps at once. The app around them is
built and released on its own, so an installed one can be older than the site.

## What a site is

The short name, the background colour and the icon of a site are the same wherever it is served, so they are in
`siteDeclarations` in `src/lib/sites/siteDeclaration.ts`, and not in `sites.json`. Omega's web
manifest and the themes of the other two sites read them there too. A site with no icon there cannot be made an app.

## The native projects

`native/ios` and `native/android` are made by Capacitor, and all the sites share the two.
`npm run app:configure` (`src/lib/nativeApp/`) makes them the app of one site, see
[Building a site's app](../getting-started/native-app.md). It writes what differs between the sites into files git ignores, and
runs `cap sync`, which puts the plugins of `package.json` in the projects. For a site on http that changes Android's tracked files
too, see [Against the dev server](../getting-started/native-app.md#against-the-dev-server).

**No site's id or name is written in the projects.** Xcode reads them from `Site.xcconfig`, and Gradle from the
`capacitor.config.json` that `cap sync` copies. `cap sync` alone does not write Xcode's, so go from one site to another
with `app:configure`.

### Checking that the apps build

The workflow `app` compiles both projects on a pull request that touches `native/`, `src/lib/nativeApp/` or the packages. It makes
them the app of the made-up domain in `native/sites.check.json`. It signs nothing, runs no app and needs no secret, so it says that
the code compiles and not that the app works. `App.entitlements`, by which iOS opens the site's links, is only used when the app
is signed, so it is not checked.

The iOS project is compiled with an older Xcode than Capacitor 9 asks for, which is 27, since GitHub gave us no machine with that.
So a build that fails there may be right in Xcode 27, and one that passes says nothing of what is new in it. An app for the store
is built with 27.

The workflow also fails when `app:configure` changes a tracked file. That means a plugin was added or removed, or Capacitor was updated,
without the changes `cap sync` makes in `native/`. Run this, and commit them:

```bash
SITES_CONFIG=native/sites.check.json npm run app:configure -- OMEGAWEB
```

## Without a connection

The app holds one page itself, which `app:configure` writes to `native/web/`. It says that the site is not reached, and leads to
the site's front page.

Capacitor would show it more often: on Android in place of the site's own error pages, and on iOS when another page load or a
download takes the place of one. `MainActivity.java` and `SiteNavigationDelegate` in `CapacitorView.swift` keep it to connections
that fail. A web view too old for Capacitor gets the page too, whatever the connection.

## What a page does with the phone

A page reaches the phone through Capacitor's plugins, only in the browser's code: in `src/app/_components/NativeApp/` when it is
for every page, and otherwise beside what needs it, as `AppLogin` in the auth kit and `phone.ts` of
`QrCodeReader`. It gets a plugin from `loadPlugin` in `NativeApp/phonePlugins.ts`, whose table lists the plugins the pages use.
That function

- gives null unless `'Capacitor' in window`, which only an app has,
- imports the plugin after that check. Never import one at the top of a file: `@capacitor/core` sets `window.Capacitor` when it is
  loaded, so a browser that loads it would pass for an app,
- gives null when the app does not have the plugin, since the installed one may be from before it had it.

`SystemBarsTone` is an example. It is part of `SiteTheme`, so the phone's bars follow the theme of the site shown.

## Signing in in the app

**A sign in happens in a tab of the phone's browser**, over the app, since Feide does not want its login shown in a web view.
What a sign in is otherwise is under [Authentication](authentication.md#one-domain-signs-users-in).

1. The app adds `APP_USER_AGENT` to its user agent. By that, and only for a site with an `app`, the start route sends the web view
   to the kit's page `appLogin` in place of the authorize endpoint.
2. That page, `AppLoginPage.tsx`, opens the authorize endpoint in the tab, and waits.
3. The code goes to the app's own address, `appRedirectUri` in `src/auth/sso/authorize.ts`, whose scheme is the app's id. A
   site's client accepts it only when its domain has an `app`.
4. The phone hands the app that address. The page takes the code to the site's callback in the web view, whose state
   cookie holds the PKCE verifier the code is exchanged with. So a code of our sign in that another app caught is of no use to it.

The answer to an earlier sign in can still come, so the page takes only the one to the sign in it started
(`ssoCallbackOfAppUrl`). The callback sends the app back to the page where it refuses a browser with a line of text.

**Being the app gives no access.** Anything can send that user agent, so `isFromAppOf` only picks between ways open to all, and so
does `isInApp` in `phonePlugins.ts`. Who may do something is decided by an authorizer, as in a browser.

**The company login does not reach the app.** It goes on to the career site in the tab and drops the app's request, so the browser
is signed in there and the app is not.

### The visitor is asked first

Any app on a phone can claim that address and start a sign in as ours. So **an app gets no code without a press on the login
form, which says that the app asks**.

- The authorize endpoint sends a sign in bound for an app (`appSignInOf`) to the login form, also for one who is signed in.
- "Fortsett" and a password sign in leave a cookie there that names the app and the one request (`consentToApp`). The endpoint asks
  for it, and takes it away with the code.
- Coming back from Feide is no press, so a Feide login costs "Fortsett" each time.

A notice shown anywhere else is not enough: an address can lead to the endpoint by another of our pages. A visitor who goes on
for the wrong app has still given it a session, since the phone decides which of two apps gets an address both claim.

Where Omega's main domain is also the auth domain, the web view of its app can reach the endpoint. When that web view asks for a
code to an app, it is sent to the login form whatever the cookie says, since only a link another app had it open would ask. A
domain set apart to sign in is another host, which Capacitor opens in the phone's browser.

### Logging out in the app

A logout in the app leaves out the auth domain's end session endpoint. The session there is in the browser the tab belongs to, out
of the web view's reach, and the login it is normally of has ended already.

"Logg ut" on the login form in the tab goes to that endpoint and back to the form, since the site's logout page would open in
the app.

## A site vouches for its app

A phone opens a site's links in an app only when the site says that the app is its own. So every domain of the site answers
`/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` (`src/app/.well-known/`), which
`src/lib/sites/appAssociation.ts` makes from the `app`.

- Each is 404 until the `app` names who signs it on that platform.
- Each is 404 on a domain set apart to sign in, which is no site's.
- An alias of a domain redirects, and neither platform follows that, so its links open in the browser.

Production's ids and certificates are set in vivat. What the deployment gives is in `deploy/README.md`.

## Links to the site

A link to a page of the site's main domain, followed anywhere on the phone, opens in the app at that page. Capacitor hands it to
`OpenedLinks`, which goes there. Another app can hand ours any address, so `pageOfOpenedLink` lets only a page of the site through.

**These stay in the browser:** what is under `/api/`, where a sign in under way comes back, the files under `/store/`, and `/terms`,
which someone registering in the browser reads on the way. A link on another domain of the site does too, as the app loads the main
one.

Each platform is told so in its own place, and `tests/lib/nativeApp/openedLinks.test.ts` holds the two to the same paths:

- **iOS** reads the paths from the association file. The host is in `App.entitlements`, which the app is only given for a site on
  https whose `app` names the Apple team.
- **Android** reads them from the `.Links` alias in `AndroidManifest.xml`. It is on from Android 12, since an older one cannot leave
  paths out.

A link in the app to any other host leaves for the phone's browser, which Capacitor does itself.

**A redirect counts as a link.** A phone's browser opens one that comes from another domain in the app too, and the end of a sign in
in the browser is one, and so is the way back from Feide where Omega's main domain is also the auth domain. So for a site with an
`app` a sign in goes on to a page with `redirectInBrowser`, which sends a browser there by a small page that takes the address first.
Safari and Chrome do not hand an app the address they are already on, which is read from their
source code and documented by neither.

## Links to uploaded files

Capacitor's web view does not download. So in an app `StoreFileLinks` opens a link to a file under `/store/`, such as the PDF of an
issue of the Ombul, in a tab of the phone's browser. The tab may not be signed in, which the store does not ask for.

## Scanning a QR code

A QR code is read with `QrCodeReader`, which picks how:

- **One code**, with `singleRead`, as on the lockers page. An app opens the phone's own scanner (`PhoneReader`).
- **Codes read one after another**, as at the door of an event. An app uses the camera feed in the page, as a browser does, since the
  phone's scanner closes with every read.

An app from before it had the scanner gets the page's reader for one code too. It may not use the camera, so there it reads only a
picture of a code.

In an app the phone buzzes with the outcome of a read, once for as long as a code is held up to the feed.

## Sharing a page and adding an event to the calendar

An app has no address bar and no share button of a browser. So in an app `ShareButton`, on an event and on a news article, shares
the page's address through the phone, and `AddToCalendarButton` on an event opens the calendar's own form with the event filled in.
The visitor picks the calendar and saves it there, so the app reads no calendar and writes in none itself.
The app needs iOS 17, from which that form asks for no access.

Both use `useHasPlugin`, which is false in a browser and in an app from before it had the plugin, and then neither is shown.
An event with no time set has no calendar button.

## Deleting the account

Apple takes no app that lets people make an account and not have it deleted from within the app, and archiving it is not enough.
So the user's settings on the site have a request for it, which an administrator of users carries out with
`userOperations.destroy`. Apple allows that it is done by hand, when the user is told how long it takes and when it is done.

A service whose rows refuse to let their user be deleted, keep what the user wrote, or mean something else without their user has
a `forgetUser` among its internal operations, which removes or changes them, and `destroy` calls each in its transaction. What must stop
the deletion, as a coming event does, is asked of the service that owns it before anything is removed. A `ChatUser` stays with its
`localpart`, see [Chat](chat.md), and what is in the chat itself is not deleted by this app.

## Push notifications

In an app, "Push-varsler på denne enheten" on a user's notification settings turns them on for the phone in place of a browser.
Which channels a user gets push from is the same setting for both, and the notification worker sends to both at once
(`dispatchPush` in `src/services/notifications/methods/operations.ts`).

- The phone's question for permission comes when the user presses the button, and never before.
- The phone then gives the app a token, which is saved with the user, the site and the platform as an `AppPushDevice`. A phone has
  one row, which moves to whoever turns them on last. Logging out deletes it.
- Apple and Google may change the token, so `AppPush` in the root layout asks for it at each full page load in an app that has
  push notifications on, and saves a changed one. It also goes to the
  page of a notification that is tapped, and only to a page of ours, since another app can hand it a tap.

The server sends straight to Apple's service (APNs) and Google's (FCM), from `src/lib/appPush/`. A phone the service says the app is
gone from is deleted. Any other failure is logged, and that push is not sent again.

**The keys** are described in `.env.default`. A platform without its key is offered no push notifications. The Apple key
belongs to one team, so the apps of all the sites must be that team's.

**What the projects need** to be built with push notifications:

- **iOS:** the entitlement in `App.entitlements`, which the app is only given for a site on https whose `app` names the
  Apple team. An app run from Xcode gets its pushes from Apple's sandbox, see `APNS_ORIGIN` in `.env.default`.
- **Android:** the file `google-services.json` of the site's app in Firebase, in `native/android/app/`, before `app:configure` is
  run. Git ignores it. Using the plugin in an app built without it closes the app. So without the file `app:configure` takes the
  plugin out of the list Android loads, and the app says that it is too old for push notifications.
