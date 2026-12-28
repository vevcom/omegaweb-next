# Native apps

A site can ship as an app in the App Store and on Google Play. Which sites do, and as what, is the `app` of the site's main
domain in `sites.json`. What it may hold is `siteAppSchema` in `src/lib/sites/domainConfig.ts`, and `DomainContext.hostApp`
reads it for the domain a request came to. No site needs one, and a site without an `app` is only a site.

## A site vouches for its app

A phone opens a site's links in an app only when the site says that the app is its own. So every domain of the site answers
`/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` (`src/app/.well-known/`), which
`src/lib/sites/appAssociation.ts` makes from the `app`.

- Each is 404 until the `app` names who signs it on that platform.
- Each is 404 on a domain set apart to sign in, which is no site's.
- An alias of a domain redirects, and neither platform follows that, so its links open in the browser.

Production's ids and certificates are set in vivat. What the deployment gives is in `deploy/README.md`.
