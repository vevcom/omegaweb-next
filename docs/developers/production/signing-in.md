# Signing in

One domain signs users in: the one `sites.json` marks `"auth": true`, such as `auth.localhost:3000` in `sites.example.json`, or Omega's main domain when the file marks none. The app is an OpenID Connect provider on that domain (`src/services/auth/oidc/`, discovery at `/.well-known/openid-configuration`), and every domain of every site is a client of it (`src/auth/sso/`, `src/app/api/sso/`).

A site's "Logg inn" goes to its own start route, which sends the browser to the auth domain; the login form renders there in the layout of the site the visitor came from, and once signed in the browser comes back with a code the site exchanges for a session of its own. So each domain keeps its own session cookie, as before, but a visitor signs in once and is signed in on every site, and logging out on one of them ends the login on them all, in that browser.

A domain set apart with `"auth": true` serves the sign in, sign up and password pages of every site, which say so themselves with `servedOn: 'auth-domain'`; any other page built with `serverPage` reaching it is sent to the domain it belongs on.

## What the deployment needs

For the deployment this means the auth host is in the ingress and the certificate like the sites' hosts, and that Feide is told of one callback alone, `https://<auth host>/api/auth/callback/feide`, since credentials and Feide are only offered there. Our auth host and callback are under vivat's [The auth domain](https://github.com/vevcom/vivat/blob/main/docs/developers/omegaweb/domains.md#the-auth-domain). The provider signs its tokens with the Omega ID key pair, `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY`, published at `/api/oidc/jwks`, so no new secret is needed.

The webmail of the mail server is a client of the provider too, the one given the mail scope, see [Mailboxes](mail.md#mailboxes). So is the sign in of the chat, `CHAT_AUTH_URL`, the one given the scope `chat_account`, which it may still ask for by its former name, `chat`: a user who signs in to the chat is given their account there, a `ChatUser`, and the token says which Matrix id is theirs. So is the status page, `STATUS_PAGE_URL`, the one of our own given the scope `roles`, see [The status page](../architecture/status.md#the-status-page). Other services are added on the site and need nothing of the deployment, see [Dynamic services](../architecture/authentication.md#dynamic-services).
