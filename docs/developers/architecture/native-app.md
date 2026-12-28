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

## What a page does with the phone

A page reaches the phone through Capacitor's plugins, in client components in `src/app/_components/NativeApp/`. It gets a plugin
from `loadPlugin` in `phonePlugins.ts` there, whose table lists the plugins the pages use. That function

- gives null unless `'Capacitor' in window`, which only an app has,
- imports the plugin after that check. Never import one at the top of a file: `@capacitor/core` sets `window.Capacitor` when it is
  loaded, so a browser that loads it would pass for an app,
- gives null when the app does not have the plugin, since the installed one may be from before it had it.

`SystemBarsTone` is an example. It is part of `SiteTheme`, so the phone's bars follow the theme of the site shown.

## A site vouches for its app

A phone opens a site's links in an app only when the site says that the app is its own. So every domain of the site answers
`/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` (`src/app/.well-known/`), which
`src/lib/sites/appAssociation.ts` makes from the `app`.

- Each is 404 until the `app` names who signs it on that platform.
- Each is 404 on a domain set apart to sign in, which is no site's.
- An alias of a domain redirects, and neither platform follows that, so its links open in the browser.

Production's ids and certificates are set in vivat. What the deployment gives is in `deploy/README.md`.
