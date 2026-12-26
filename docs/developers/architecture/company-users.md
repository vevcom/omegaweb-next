# Company users

A company user is a person who acts for a company on the career site. It is an account of its own, the `CompanyUser` model, and not a `User`: it belongs to one company, has no memberships and holds no permissions beyond those of a visitor.

## The session

A session belongs to a user, to a company user or to no one, and never to two of them. `SessionType` in `src/auth/session/Session.ts` is typed so: a session with a `companyUser` has `user: null`, and only a session with a user has memberships, which are the empty list for the other two. `session.user` therefore still means an Omega user everywhere. `Session.fromToken` builds the session a cookie carries and is the one place the kind is decided.

## Authorizing

`Require` has `.companyUser()`, `.companyUserId()`, `.companyMember()` and `.companyAdmin()`. The company and whether the user is its admin are on the session, as memberships are, so the checks ask no database. A company user who is turned away gets `UNAUTHORIZED`, not `UNAUTHENTICATED`, and is not sent to the login. The career site's `/profile` sends a company user to their own page under the company.

## Signing in

A company user signs in with email and password on the career site alone, at `/career/company-login`. A visitor finds it under "Logg inn" in the career site's navigation, beside the student's login, in its footer, and at the top of the career site's login form.

A site's login form offers such a second login when its `AuthPagesConfig` names one in `secondLogin`, with the link the site builds to it and the names of the two logins, and links to it with the page the visitor was going to as its `callbackUrl`. The company login lands on its `callbackUrl` when it is a page of the career site (`companyLoginCallbackUrl`), and on the frontpage otherwise, and offers the student's login at its top with the same callback. Both show the switch as `LoginSwitch`, with the names of `careersAuthPages.secondLogin`, so it reads the same from either side.

NextAuth has a credentials provider of its own for them, `company-credentials`, beside the user's (`src/auth/nextAuth/companyCredentials.ts`). `loginProviders` in `authOptions.ts` is the one place that says where NextAuth offers each login: the company login on every domain that serves the career site, and the user's logins on the auth domain alone. With a dedicated auth domain, the career site's domain offers the company login and the auth domain the user's. Without one, Omega's main domain is the auth domain and serves the career site under `/career`, so it offers all three.

The form is served on the career site, so NextAuth starts the session on the domain the visitor is on. Its `authorize` refuses a request that already carries a session. Feide has no part in it. The OpenID Connect provider and a site's start route treat a company user as not signed in, through `readUserSessionToken`, so the session never reaches another domain.

The token is built in `companySessionTokenOf` and ends when the company user is deactivated, removed or ends their sessions, which a new password and a changed role do by bumping `CompanyUser.sessionEpoch`.

## Accounts

Choosing a password and changing an email are under [Account flows](account-flows.md).

## Elsewhere

A company user has no use of the other sites. Their layouts show `CompanyUserBand`, which leads back to the career site.
