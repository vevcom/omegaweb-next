# Mail in production

Mail is **not** part of this repo's manifests. It is received by the Stalwart server in [mail-infrastructure](https://github.com/vevcom/mail-infrastructure), and [vivat](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/index.md) holds our installation of it. Stalwart does not read this app's database: the mail server sync worker pushes the addresses of the aliases and the users into it, and every site domain as a domain, through Stalwart's management API (`src/lib/mailServerSync/`), see [Mail server sync](../architecture/mail-server-sync.md). It runs when `EMAIL_ADMIN_URL`, `EMAIL_ADMIN_USER` and `EMAIL_ADMIN_PASSWORD` are set. The app only allows aliases on the domains in `sites.json`, and a site's domain receives mail once its MX record leads to the server. The DNS is the installation's, ours under vivat's [DNS of the mail](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/dns.md).

## Mailboxes

An alias is for correspondence: every alias also keeps its mail in a mailbox on the mail server, and the people who receive the alias's mail read it in the webmail and answer from there as the alias: those on the alias's mailing lists, directly or as active members of a group on one. There is no alias without a mailbox; what only goes out to many is a notification. Owning an alias is administering it and gives no mailbox access of its own; a user sees the aliases they receive mail on, and the way into the webmail, under "E-post" on their own pages.

The webmail and the mailboxes are one setting, `EMAIL_WEBMAIL_URL`: the webmail's origin, whose host is also the domain of the accounts of those who sign in there.

A mailbox is a group account at the alias's own address, on the alias's own domain, so its members see the alias in the webmail and answer as it: `styret@omega.ntnu.no` and `styret@contactor.omega.ntnu.no` are two mailboxes. The sync creates it, moves it with the alias and destroys it when the alias is deleted (`src/lib/mailServerSync/mailboxes.ts`). The server lets an address be a mailbox or a mailing list, not both, so with mailboxes the alias is no longer a list.

The mailbox runs a script instead, which keeps the mail and, while the alias forwards, sends a copy to a list of the addresses the alias reaches, on `forward.<webmail host>`, a domain for those lists alone, which needs no DNS (`src/lib/mailServerSync/forwarding.ts`). The sync makes neither that domain nor the webmail host's: both are in the mail server's plan, see mail-infrastructure's [Whose the domains are](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/mailboxes.md#whose-the-domains-are), and without them the sync leaves every address as it was.

The copy says at its top that the mail came to the alias and links to the webmail, where it is answered as the alias. Writing that into the mail breaks the sender's signature, so the copy goes out from the alias, signed by the server, with the sender as the address answers go to.

Who may open a mailbox is who receives the alias's mail, and the sync is what tells the server (`src/lib/mailServerSync/memberships.ts`). The webmail signs its users in through the provider on the auth domain, as a client named by its host, and the token it hands the mail server only says who the user is: it carries the mail scope, without which Stalwart refuses it, and no list of mailboxes.

The sync makes a user's account ahead of their first sign in, and every minute it makes the account a member of exactly the mailboxes of the aliases the user receives. So someone put on an alias has its mailbox within the minute, and someone taken off loses it, also when they read it with an app password in a mail client and never sign in again.

The sync takes the members out of a mailbox before it destroys it, which the server otherwise refuses. Being Stalwart's admin is the only other way in.

Stalwart needs an OpenID Connect directory for this, see mail-infrastructure's [The directory](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/signing-in.md#the-directory). The webmail's host is in several places that must agree, `EMAIL_WEBMAIL_URL` among them: ours are listed under vivat's [The webmail's host](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/signing-in.md#the-webmails-host).

## Outbound mail

Outbound mail is sent by the app itself, with nodemailer, against `EMAIL_SERVER` using `EMAIL_PORT` and `EMAIL_SECURE`, see `src/services/mail/send/constants.ts`. In production that is the same Stalwart, on the listener mail-infrastructure sets up for the app, port 2525, which asks for no login, see its [How the application sends](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/sending.md). So the app has no account on the server and no password. The values we run with are under vivat's [The application](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/application.md).

`EMAIL_TLS_SERVERNAME` goes with it, set to the server's public name: the app reaches the server by its in-cluster name, and the certificate is for the public one, so that is the name it is verified by. `EMAIL_TLS_ALLOW_SELF_SIGNED=true` is for the dev mail server alone, whose certificate is self-signed.

The app gives no login at all: `EMAIL_USER` and `EMAIL_PASSWORD` are not read, so a value left behind in an environment cannot make it try one.

Senders may be on any domain in `sites.json`, so every domain mail is sent from needs SPF and DKIM records that cover how it leaves, or it lands in spam. How mail from `omega.ntnu.no` leaves, and its records, are under vivat's [Outbound](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/dns.md#outbound) and [DKIM and DMARC](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/dns.md#dkim-and-dmarc).
