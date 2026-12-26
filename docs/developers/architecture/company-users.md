# Company users

A company user is a person who acts for a company on the career site. It is an account of its own, the `CompanyUser` model, and not a `User`: it belongs to one company, has no memberships and holds no permissions beyond those of a visitor.

## The session

A session belongs to a user, to a company user or to no one, and never to two of them. `SessionType` in `src/auth/session/Session.ts` is typed so: a session with a `companyUser` has `user: null`, and only a session with a user has memberships, which are the empty list for the other two. `session.user` therefore still means an Omega user everywhere. `Session.fromToken` builds the session a cookie carries and is the one place the kind is decided.

## Authorizing

`Require` has `.companyUser()`, `.companyUserId()`, `.companyMember()` and `.companyAdmin()`. The company and whether the user is its admin are on the session, as memberships are, so the checks ask no database. A company user who is turned away gets `UNAUTHORIZED`, not `UNAUTHENTICATED`, and is not sent to the login. The career site's `/profile` sends a company user to their own page under the company.

The users of a company are managed by its own admin and by those with `COMPANY_ADMIN`. The search across companies, `searchAcrossCompanies` in `src/services/careers/companies/users/`, takes `COMPANY_ADMIN` alone, since it reads the users of other companies.

## Signing in

A company user signs in with email and password at `/career/company-login`, in the career site's look and on the auth domain, as a user does. The login held there signs them in on every site, see [Authentication](authentication.md). A visitor finds it under "Logg inn" in the career site's navigation, beside the student's login, in its footer, and at the top of the career site's login form.

A site's login form offers such a second login when its `AuthPagesConfig` names one in `secondLogin`, with the link the site builds to it and the names of the two logins, and links to it with the page the visitor was going to as its `callbackUrl`. The company login lands on its `callbackUrl` when it is a page of the career site (`companyLoginCallbackUrl`), and on the frontpage otherwise, and offers the student's login at its top with the same callback. Both show the switch as `LoginSwitch`, with the names of `careersAuthPages.config.secondLogin`, so it reads the same from either side.

NextAuth has a credentials provider of its own for them, `company-credentials`, beside the user's (`src/auth/nextAuth/companyCredentials.ts`). `loginProvidersOn` in `authOptions.ts` says where NextAuth offers the logins, which is on the auth domain alone. The four pages under `(company-auth)` say themselves that they are served there, with `servedOn: 'auth-domain'`, the links to them do too, and the links in the mails go straight there. Once signed in, the form sends the browser to the start route of the career site's main domain, which gets its session as at any sign in.

Feide has no part in it. The token is built in `companySessionTokenOf` and is refused when the company user is deactivated or removed. A new password and a changed role end their login sessions, see [Authentication](authentication.md).

## Accounts

Choosing a password and changing an email are under [Account flows](account-flows.md).

## Elsewhere

A company user has no use of the other sites but to see their company's events there, and is signed in there as well when they tap the login or open what takes one. Their layouts show `CompanyUserBand`, which leads back to the career site and to the site's logout.
