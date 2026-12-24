# Mail in production

Mail is **not** part of this repo's manifests. It is received by the Stalwart server in [mail-infrastructure](https://github.com/vevcom/mail-infrastructure), which forwards every alias to the members behind it. Stalwart does not read this app's database: the mail server sync worker pushes every alias into it as a mailing list with the resolved members as recipients, and every site domain as a domain, through Stalwart's management API (`src/lib/mailServerSync/`). It runs when `EMAIL_ADMIN_URL`, `EMAIL_ADMIN_USER` and `EMAIL_ADMIN_PASSWORD` are set. The app only allows aliases on the domains in `sites.json`, so a site's domain receives mail once it has an alias and an MX record.

## Mailboxes

An alias is for correspondence: every alias also keeps its mail in a mailbox on the mail server, and the people who receive the alias's mail read it in the webmail and answer from there as the alias: those on the alias's mailing lists, directly or as active members of a group on one. There is no alias without a mailbox; what only goes out to many is a notification. Owning an alias is administering it and gives no mailbox access of its own; a user sees the aliases they receive mail on, and the way into the webmail, under "E-post" on their own pages.

The webmail and the mailboxes are one setting, `EMAIL_WEBMAIL_URL`: the webmail's origin, whose host is also the domain of the accounts of those who sign in there.

A mailbox is a group account at the alias's own address, on the alias's own domain, so its members see the alias in the webmail and answer as it: `styret@omega.ntnu.no` and `styret@contactor.no` are two mailboxes. The sync creates it, moves it with the alias and destroys it when the alias is deleted (`src/lib/mailServerSync/mailboxes.ts`). The server lets an address be a mailbox or a mailing list, not both, so with mailboxes the alias is no longer a list.

The mailbox runs a script instead, which keeps the mail and sends a copy to a list of the addresses the alias reaches, on `forward.<webmail host>`, a domain for those lists alone, which needs no DNS (`src/lib/mailServerSync/forwarding.ts`). The sync makes neither that domain nor the webmail host's: both are in the mail server's plan, which [mail-infrastructure](https://github.com/vevcom/mail-infrastructure) documents and vivat fills in, and without them the sync leaves every alias as it was.

The copy says at its top that the mail came to the alias and links to the webmail, where it is answered as the alias. Writing that into the mail breaks the sender's signature, so the copy goes out from the alias, signed by the server, with the sender as the address answers go to.

Who may open a mailbox is who receives the alias's mail, and the sync is what tells the server (`src/lib/mailServerSync/memberships.ts`). The webmail signs its users in through the provider on the auth domain, as a client named by its host, and the token it hands the mail server only says who the user is: it carries the mail scope, without which Stalwart refuses it, and no list of mailboxes.

Stalwart makes an account for the user at their first sign in, and every minute the sync makes each such account a member of exactly the mailboxes of the aliases its user receives. So someone put on an alias has its mailbox within the minute, and someone taken off loses it, also when they read it with an app password in a mail client and never sign in again.

The sync takes the members out of a mailbox before it destroys it, which the server otherwise refuses. Being Stalwart's admin is the only other way in.

Stalwart needs an OpenID Connect directory for this, with the issuer, `claimUsername` preferred_username, `usernameDomain` the webmail host, `acceptedAudiences` the webmail host and no `claimGroups`, since the memberships are the sync's, which [mail-infrastructure](https://github.com/vevcom/mail-infrastructure) documents and vivat fills in.

## Outbound mail

Outbound mail is sent by the app itself, with nodemailer, against `EMAIL_SERVER` using `EMAIL_PORT` and `EMAIL_SECURE`, see `src/services/mail/send/constants.ts`. In production that is the same Stalwart, on the listener mail-infrastructure sets up for the app: port 2525, which asks for no login and takes every sender, and which only the app can reach. So the app has no account on the server and no password, which matters once Stalwart signs people in through the app's own provider and refuses every password.

`EMAIL_TLS_SERVERNAME` goes with it, set to the server's public name: the app reaches the server by its in-cluster name, and the certificate is for the public one, so that is the name it is verified by. `EMAIL_TLS_ALLOW_SELF_SIGNED=true` is for the dev mail server alone, whose certificate is self-signed.

The app gives no login at all: `EMAIL_USER` and `EMAIL_PASSWORD` are not read, so a value left behind in an environment cannot make it try one.

Senders may be on any domain in `sites.json`, so every domain mail is sent from needs SPF and DKIM records that cover the server, or it lands in spam. vivat's README has the values and the DNS.
