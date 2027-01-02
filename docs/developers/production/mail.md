# Mail in production

Mail is **not** part of this repo's manifests. It is received by the Stalwart server in [mail-infrastructure](https://github.com/vevcom/mail-infrastructure), and [vivat](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/index.md) holds our installation of it. Stalwart does not read this app's database: the mail server sync worker pushes the addresses of the aliases and the users into it, and every site domain as a domain, through Stalwart's management API (`src/lib/mailServerSync/`), see [Mail server sync](../architecture/mail-server-sync.md). It runs only when the settings of that API are all set, see `src/lib/mailServerSync/constants.ts`. The app only allows aliases on the domains in `sites.json`, and a site's domain receives mail once its MX record leads to the server. The DNS is the installation's, ours under vivat's [DNS of the mail](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/dns.md).

## Mailboxes

An alias is for correspondence: every alias also keeps its mail in a mailbox on the mail server, and the people who receive the alias's mail read it in the webmail and answer from there as the alias: those on the alias's mailing lists, directly or as active members of a group on one. There is no alias without a mailbox; what only goes out to many is a notification. Owning an alias is administering it and gives no mailbox access of its own; a user sees the aliases they receive mail on, and the way into the webmail, under "E-post" on their own pages.

The webmail and the mailboxes are one setting, `EMAIL_WEBMAIL_URL`: the webmail's origin, whose host is also the domain of the accounts of those who sign in there.

A mailbox is a group account at the alias's own address, on the alias's own domain, so its members see the alias in the webmail and answer as it: `styret@<Omega's domain>` and `styret@<the career site's domain>` are two mailboxes. The sync creates it, moves it with the alias and destroys it when the alias is deleted (`src/lib/mailServerSync/mailboxes.ts`). The server lets an address be a mailbox or a mailing list, not both, so with mailboxes the alias is no longer a list.

The mailbox runs a script instead, which keeps the mail and, while the alias forwards, sends a copy to a list of the addresses the alias reaches, on `forward.<webmail host>`, a domain for those lists alone, which needs no DNS (`src/lib/mailServerSync/forwarding.ts`). The sync makes neither that domain nor the webmail host's: both are in the mail server's plan, see mail-infrastructure's [Whose the domains are](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/mailboxes.md#whose-the-domains-are), and without them the sync leaves every address as it was.

The copy says at its top that the mail came to the alias and links to the webmail, where it is answered as the alias. Writing that into the mail breaks the sender's signature, so the copy goes out from the alias, signed by the server, with the sender as the address answers go to.

Who may open a mailbox is who receives the alias's mail, and the sync is what tells the server (`src/lib/mailServerSync/memberships.ts`). The webmail signs its users in through the provider on the auth domain, as a client named by its host, and the token it hands the mail server only says who the user is: it carries the mail scope, without which Stalwart refuses it, and no list of mailboxes.

The sync makes a user's account ahead of their first sign in, and each run makes the account a member of exactly the mailboxes of the aliases the user receives. So someone put on an alias has its mailbox at the next run of the sync, and someone taken off loses it then, also when they read it with an app password in a mail client and never sign in again.

The sync takes the members out of a mailbox before it destroys it, which the server otherwise refuses. Being Stalwart's admin is the only other way in.

Stalwart needs an OpenID Connect directory for this, see mail-infrastructure's [The directory](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/signing-in.md#the-directory). The webmail's host is in several places that must agree, `EMAIL_WEBMAIL_URL` among them: ours are listed under vivat's [The webmail's host](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/signing-in.md#the-webmails-host).

## Outbound mail

Outbound mail is sent by the app itself, with nodemailer, through the server the `EMAIL_` settings name. `.env.default` says what each of them is, and `src/services/mail/send/constants.ts` how they are used. In production that is the mail server above, on the listener mail-infrastructure sets up for the app, see its [How the application sends](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/sending.md). The values we run with are under vivat's [The application](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/application.md).

**The app gives the server no login**, and has no setting for one. The mail server signs people in through this app, so the app has no account there to sign in with. The listener takes its mail without.

The connection is encrypted, and the server's certificate is verified. When the app reaches the server by another name than the certificate is for, as it does inside a cluster, `EMAIL_TLS_SERVERNAME` has to say which name that is, or no mail is sent. Only the mail server of development goes unverified.

Senders may be on any domain in `sites.json`, so every domain mail is sent from needs SPF and DKIM records that cover how it leaves, or it lands in spam. How our mail leaves, and its records, are under vivat's [Outbound](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/dns.md#outbound) and [DKIM and DMARC](https://github.com/vevcom/vivat/blob/main/docs/developers/mail/dns.md#dkim-and-dmarc).

## System mail

A system mail is one mail to one address due to some system event, such as a forgotten password or a paid cabin booking. It is implemented once with `implementSystemMail` (`src/services/mail/send/implement.ts`), in a file of its own beside what sends it, such as `src/services/users/emailChangedMail.tsx`: `about`, the schema of what it is about, and `compose`, which makes of that whom it is to, its subject and its body. What it returns are operations, called with `internalCall` and what the mail is about as their `data`. ESLint refuses the operations of `mail/send` to the services outside that folder and to the capabilities.

Which of them is called says who hears of a failure, whether the mail could not be made or the mail server did not take it:

- `send` rejects, for one who waits for the mail and is to be told, or who does something of their own about it, as a cabin booking's payment completion flags it for an admin.
- `sendOrLog` logs the mail's `logLine` instead, for a mail about what stands whether or not it is sent, and rejects only data that `about` refuses, as any operation does. Only a mail with a `logLine` has it.

## How a mail is handed over

**A sending is answered once the mail server has taken the mail or it has failed**, so what a worker writes down as sent is sent (`src/services/mail/send/mailHandler.ts`). The mail handler has a sender for each purpose, each with connections of its own. `toOne` is for a mail someone waits for, such as a system mail, and one the server did not take is an error to the caller. `toMany` is for notifications and weekly digests, and answers with what became of each mail, one word of those in `MailOutcome` (`mail/send/types.ts`), which its caller has to look at.

One whose mail to a notification cannot be made is left out and logged as an error, and the others are mailed. When none can be made, the notification is tried again until it is given up.

Of the mails given to `toMany.send` at once, one the server refuses for good is logged and left out, and those it answers to try again later are tried again by the same call, a few at a time, for as long as it goes on taking some. The call begins no mail after the time `mailSending` gives it, ends once the server is lost, which it also is when it has been silent for as long as `lostAfterSilenceMs` there says, and gives those still not taken in the order they are best asked for next.

What the server has of them all is asked of `sendMailLib.serverHas` (`mail/send/lib.ts`). When it has none, since it was not there or took none, a notification is tried again whole, beginning with those it was not asked to take. When it took some, or was lost with some on their way, which it may then have, the worker remembers in memory whose mails are left and tries those alone. What follows from each try is decided by `afterRound` (`notifications/methods/lib.ts`), and `emailDispatch` (`notifications/methods/constants.ts`) says when the mails left are given up, and when a notification none was taken of or none of whose mails can be made is, and `weeklyDigest` when a weekly digest is.

With connections of its own, a system mail does not wait for a notification to many. How many connections there are, how often one is opened, and how many mails go on each and in a second, keeps within what Stalwart takes. All of it is declared in `mailSending` (`mail/send/constants.ts`).

What knows nodemailer is in `src/lib/smtp/`: a `MailPool` is asked to take a mail and tells what became of it. Which pools the app sends through is decided in `mail/send/pools.ts`: those of our mail server, those of a test account at Ethereal in development without a server, and in a test run ones that reach nothing.

**A mail that only tells of what is already decided is sent once that is committed**, never in its transaction, since a mail server that is slow or says no would undo it. A payment completion hook returns the sending of its mail for that (`PaymentCompletionHook`).
