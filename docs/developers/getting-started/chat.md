# Chat in development

The chat is a Matrix homeserver that signs its users in through this app. To run it, start the stack with it:

```bash
npm run docker:dev -- --chat
```

It comes from the [chat-infrastructure](https://github.com/vevcom/chat-infrastructure) repo, which is the `chat-infrastructure/` submodule that `--chat` checks out. Without `--chat` nothing depends on the submodule.

Open the client at http://chat.localhost:8090 and sign in: it sends you to this app's login on the auth domain, and back as `@<username>:chat.localhost`. The first time, the chat's sign in shows the Matrix id and the name you get there, and asks you to confirm. `CHAT_AUTH_URL` in `.env.default` already names that sign in.

Then set `CHAT_HOMESERVER_URL=http://synapse:8008` in `.env`; the other chat values in `.env.default` already match. The app then keeps the chat in step with what is here: an account is called what its user is, a deleted user's account is deactivated, and the chat spaces are made with their members and admins. A change reaches the chat at the next run of the sync, see [The chat sync](../architecture/chat.md#the-chat-sync).

The homeserver tells the app of every message too, at the `CHAT_APPSERVICE_URL` of `.env.default`, signed with `CHAT_HS_TOKEN`: with both in `.env` when the chat starts, a message in a room of a space becomes a notification here.

The addresses are in `chat-infrastructure/dev/README.md`. Production refuses to start on the development values of `CHAT_AS_TOKEN` and `CHAT_MAS_CLIENT_SECRET`, as it does on the other development secrets. The version of the chat is the submodule's commit, which is bumped like any dependency.
