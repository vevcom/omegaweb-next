# Mail server sync

The mail server sync is how the addresses of the aliases and the users, see [Mail addresses](mail-addresses.md), reach the mail server, Stalwart, which cannot read them from the database the way Postfix did. Each run makes the server's domains match the sites' mail domains, and the server's view of every alias and every user's address match the database.

The sites' domains are the only ones it creates, since `sites.json` is the one list of them. The webmail's host and `forward.<webmail host>` are the mail installation's, so the infrastructure's plan for the server holds them and the sync only looks them up, see mail-infrastructure's [Whose the domains are](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/mailboxes.md#whose-the-domains-are).

## Aliases

Without a webmail an alias is a mailing list at its address, with the addresses it reaches as recipients. With one, an alias is a mailbox, since an alias is for correspondence: a group account at the alias's own address (`src/lib/mailServerSync/mailboxes.ts`, matched by address first and by the id the alias remembers second), so members see and answer as the alias. The server lets an address be a mailbox or a list, not both, so the mailbox runs a Sieve script that keeps the mail and, while the alias [forwards](#forwarding-to-a-private-email), sends one copy to a list of the alias's addresses on `forward.<webmail host>`, with a notice at its top that it is answered in the mailbox (`src/lib/mailServerSync/forwarding.ts`).

The webmail's host is the domain of the accounts that sign in. The app has no account there: it sends through a listener that asks for no login, see `mail/send/constants.ts`.

## When it runs

The sync is the worker `mail`, and how often it runs is in `src/workers/definitions.ts`. It runs only when the settings of the server's management API are all set, and keeps mailboxes only when the webmail is set too, see `src/lib/mailServerSync/constants.ts`. The client for the server's JMAP management API is `src/lib/mailServerSync/client.ts`. Code changing aliases, mailing lists or memberships leaves the server to it.

## A change the server refuses

A change the server refuses does not stop a run: every step does what it can, and the run throws at its end naming what was refused, so one alias the server will not take does not keep the others from it. The one exception is the domains the mailboxes take: when the server lacks the webmail's domain or the forwarding domain, the run ends there and leaves every address as it was. When only the forwarding domain is missing, it first takes those who no longer receive an alias out of its mailbox (`revokeMemberships`), since someone taken off an alias must still lose its mailbox.

## Who may open a mailbox

Who may open a mailbox is who receives the alias's mail, and the sync is what tells the server: every run it makes a user's account a member of exactly the mailboxes of the aliases they receive (`src/lib/mailServerSync/memberships.ts`). The token the webmail signs in with says who the user is and nothing about mailboxes.

## Users' mailboxes

A user's own address is a mailbox too: the account they sign in to (`src/lib/mailServerSync/userMailboxes.ts`). The server signs a user in by `<username>@<webmail host>`, so the sync keeps that name as an alias of the account and moves the account itself to the user's address, which is why a changed address keeps its mail. A user is given their account ahead of their first sign in, an archived user's is left where it is, and a deleted user's is destroyed.

## Forwarding to a private email

While an address has `forwardsToPrivateEmail` on, its mailbox also sends a copy on: an alias's to the list of the addresses it reaches, a user's straight to their private email. With it off, an alias's mailbox only keeps the mail, and a user's runs no script of ours, so one of their own may run. Without a webmail there is no mailbox to keep mail in, so every address is a list that forwards whatever the setting says.

A report of a failed delivery is kept in the mailbox and not sent on. The copy leaves with the mailbox's address as the one a failure is reported to, so a report sent on would fail at the same address and be reported again, without end. What tells a report from other mail is in `src/lib/mailServerSync/forwarding.ts`.

## Users without an address

Before each sync the worker gives every user without an address the one they have by default (`giveMissingVevenMailAddresses`).
