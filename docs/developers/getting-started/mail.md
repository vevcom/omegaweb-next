# Mail in development

By default the app sends mail through Ethereal and logs a preview url for every mail instead. To run the real mail server, the one production runs, start the stack with it:

```bash
npm run docker:dev -- --mail
```

It comes from the [mail-infrastructure](https://github.com/vevcom/mail-infrastructure) repo, which is the `mail-infrastructure/` submodule that `--mail` checks out, so the mail server in development is the one production runs. Without `--mail` nothing depends on the submodule.

Then set `EMAIL_SERVER=stalwart` and `EMAIL_ADMIN_URL=http://stalwart:8080` in `.env`; the other mail values in `.env.default` already match. The app sends through the server's listener for it, with no login. Stalwart opens that listener when it starts, so after the first start with `--mail` on a fresh volume, restart the `stalwart` container once, or sending is refused. The command is under mail-infrastructure's [Starting it](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/development.md#starting-it).

The app also keeps a mailbox on the server for every alias, and an account for the users. A mail to an alias is in the alias's own mailbox, which the [webmail](http://mail.omegaweb.localhost:8081) shows to everyone who receives the alias's mail once they sign in there with their account here, see [Mailboxes](../production/mail.md#mailboxes). While the alias forwards, a copy also reaches each member behind it: in [Mailpit](http://localhost:8025) for an external address, in a mailbox for a local one. `EMAIL_WEBMAIL_URL` in `.env.default` already names that webmail. The addresses and credentials are under mail-infrastructure's [Addresses](https://github.com/vevcom/mail-infrastructure/blob/main/docs/developers/development.md#addresses).

Production refuses to start on the development value of `EMAIL_ADMIN_PASSWORD`, as it does on the other development secrets. The version of the mail server is the submodule's commit, which is bumped like any dependency.
