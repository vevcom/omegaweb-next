# Authentication

- Uses NextAuth.js v4 with custom JWT tokens
- Auth configuration in `src/auth/nextAuth/`
- Session management via `ServerSession` and `Session` classes. `ServerSession.fromNextAuth()` reads the session of a request, and `RenderCacheServerSession.fromNextAuth()` that of a render, once for all that ask in it, see [Calling services](../frontend/calling-services.md#the-session-of-a-render)
- Custom visibility and authorization system

## Login sessions

### A login session is a row

Each login in a browser is a `LoginSession` of a user or of a company user (`src/services/auth/loginSessions/`), and every session token carries its id as `sid`. The sites a visitor goes on to from the auth domain get tokens of the same login session.

At each request the `decode` of `authOptions.ts` hands the token to `standingSessionToken` (`src/auth/nextAuth/sessionToken.ts`), which reads the row, and in that one statement whether its owner may still have it: a user who is not archived and still has the password or the Feide account they signed in with, or an active company user with a password. A token whose row has ended, has run out or is gone is refused, and so is one without a `sid`. The `sid` never reaches the browser's code: the `session` callback leaves it out.

`revocationCheckMaxAge` (`src/auth/nextAuth/constants.ts`) is how long a token is trusted before its row is read again, by the `checkedAt` it carries. It is 0, so the row is read at each request. Above 0 a revocation takes up to that long to be seen, and its comment says what else it gives up.

### Logging out and signing in again

**A logout ends the row**, so no token of that login is good any more, on any site, and no other login of the user is touched. NextAuth's route (`src/app/api/auth/[...nextauth]/route.ts`) does it for the session of the domain the visitor is on, at a sign-out NextAuth has accepted, and the provider's end session endpoint, where the logout page goes on to, for the one on the auth domain.

Both learn the `sid` from the cookie alone (`sidOfCookie` in `src/auth/sso/session.ts`), and where the row cannot be ended they answer an error and leave the cookie, so the visitor is told and can try again. NextAuth's route answers the same to a sign-out NextAuth refuses for its csrf token, when the cookie is of a login.

**A sign in ends the login it takes the place of.** NextAuth's route does so on the auth domain for every login, of a user and of a company user alike, before the answer that sets the new cookie is given, and `startSession` does so on a site whose cookie is of another login than the one handed on. The other sites that had the earlier login are signed out, and get the new one when the visitor signs in there.

The server knows an earlier login by the cookie of the domain it answers on alone, so a site whose login is not tapped keeps one the auth domain no longer had a cookie of. The two login forms offer whoever is signed in to go on or to log out, and not the form.

### Ending sessions and renewing tokens

**Ending an account's sessions** ends its rows, with `loginSessions: endedLoginSessions()` in the update of the user or company user that asks for it (`src/services/auth/invalidateSession.ts`), as a new password and a changed company role do.

**What a token holds**, the user or company user, the memberships and the permissions, is read again when its row has been marked stale since, or when it is older than `permissionsMaxAge`. A write that changes any of it marks the rows in its own transaction: `loginSessions: staleLoginSessions` in an update of the user or company user itself, and `invalidateOneUserSessionData`, `invalidateManyUserSessionData`, `invalidateAllUserSessionData` or `invalidateCompanySessionData` for anything else. A write that forgets it is seen within `permissionsMaxAge`.

The row runs out `loginSessionLifetime` after it was last extended, which a request does once a day at most, so it always outlasts the cookie. The `loginSessions` worker removes the rows that have run out.

## One domain signs users in

One domain signs users in, the auth domain of `sites.json` (`"auth": true`, or Omega's main domain without one). The app is an OpenID Connect provider there (`src/services/auth/oidc/`), and every site domain is a client of it (`src/auth/sso/`, `src/app/api/sso/`): a site's login link is its start route, the login form itself lives on the auth domain, and the callback starts the site's own session with the same token NextAuth builds (`src/auth/nextAuth/sessionToken.ts`). What is handed on is the login session, whoever it is of: the code names it by its `sid`, and `accountKinds` (`src/services/accountFlows/kinds.ts`) gives the kind of account of its login, whose `accountIdOf` tells `startSession` the account from the row and whose `sessionTokenOf` builds the token. The webmail and the chat's sign in are for users alone (`forUsersAlone` in the declaration of each): a company user they send to the provider is sent back with `access_denied`, and no token of the provider is made for one, nor for a code whose login session has ended. Who is signed in is held on the auth domain, so a site's start route goes there also when the site has a session, and the site gets the login held there in its place.

The start route keeps the page the visitor was going to in its state cookie, and also sends it to the authorize endpoint as a parameter of our own, `destination`, beside `site`, when it is short enough not to cost the sign in its url (`SSO_DESTINATION_MAX_ENCODED_LENGTH`). The authorize endpoint hands it on to the login form beside the `callbackUrl` that resumes the authorization, and does nothing else with it: it is no part of the protocol and never decides where a code goes. The form only carries it to the site's second login, see [Company users](company-users.md).

## The pages on the auth domain

The pages of the auth kit (`src/app/_pageKits/auth/pages/`) say themselves that they are served there, with `servedOn: 'auth-domain'` in the page's declaration, set in the kit and never in a site's mount, and so do the pages of the company login; the logout page does not, since it clears the cookie of the domain the visitor is on. `serverPage` sends a request for a page on a domain that does not serve it on to the one that does, with its path and query: such a page to the auth domain, and any other page away from a domain set apart to sign in.

Neither the proxy nor `DomainContext.resolveHref` knows an auth page from its path, so a link to one resolves as a page of its site and reaches the auth domain by that redirect. A link that knows its page is served there says so, with `servedOn="auth-domain"` on `SiteLink` or `{ servedOn: 'auth-domain' }` to `siteRedirect` and the site router's `push`, and then goes straight there: the links between the kit's pages do, so a visitor on a domain set apart to sign in stays on it. What must go straight there, the redirects to the login form and the links in the sign up and password emails, uses `DomainContext.authDomainUrl`.

`authPagePaths` in `src/app/_pageKits/auth/paths.ts` lists the kit's pages for `authLinks`, checked against the route folders by a test.

## The clients and the scopes

A service that signs its users in through the provider is declared by the service that owns it, with `implementSpecialOidcService` (`implementSpecialService.ts`): how its client is found for a client id, which is none while it is not set up, where the client takes the code back, the scopes it may be given, whether it is for users alone, what a sign in sets up first, and where it takes a visitor who has logged out. The site domains are the provider's own (`siteService.ts`), the webmail of `EMAIL_WEBMAIL_URL` is the mail's (`src/services/mail/oidcService.ts`), and the chat's sign in of `CHAT_AUTH_URL` the chat's (`src/services/chat/oidcService.ts`), see [Chat](chat.md). `clients.ts` gathers them in one list, so a new service is a declaration and its place in that list. Nothing else of the provider knows one from another, but for the claims in `scopes.ts`: who the user is on the chat is read there, and a new service with a claim of its own needs a scope there and in `scopeNames.ts` too. The provider's endpoints are service operations behind `apiHandler` (`src/app/api/oidc/`).

`OIDC_SCOPES` in `scopeNames.ts` names the scopes apart from the server, so the schemas can read them, and `oidcScopes` in `scopes.ts` is the one table of them, which the compiler holds to the same names: the claims of each and how each claim is read. Who may have a scope is said by the services that list it, so the mail scope `urn:ietf:params:oauth:scope:mail`, which the mail server refuses a token without and which brings no claim, is given to the webmail alone. A scope is named for what it tells about the user, not for the service that asks. A former name still taken is in `FORMER_SCOPE_NAMES` in `scopeNames.ts`, and goes once no client asks by it. `oidcProtocol` in `constants.ts` names the protocol's fixed values once and `oidcWireNames` in `wire.ts` the parameters' spelling.

What this asks of the deployment is under [Signing in](../production/signing-in.md).
