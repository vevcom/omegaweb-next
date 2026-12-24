# Chat

The chat is a Matrix homeserver outside this repo, in chat-infrastructure. The code uses Matrix's words: a space is a group of rooms with a member list, a room is where messages are written, and the homeserver is the whole installation.

## Signing in

The chat signs its users in through the provider on the auth domain. Its sign in service, MAS, is a client there, named by the host of `CHAT_AUTH_URL` (`src/services/chat/constants.ts`). Left unset, there is no chat.

## Chat users

A user's account on the chat is a `ChatUser` row (`src/services/chat/users/`), and a user without one is not on the chat. Signing in to the chat is what gives a user theirs: the chat client of the provider has `beforeCode`, which calls `chatUserOperations.optIn` before the code is issued. No other code creates one.

## The localpart

`ChatUser.localpart` is what stands before the colon in the user's Matrix id. It is made from the username once (`localpart.ts`) and never changes, since Matrix does not let it. The token tells MAS which it is, as the claim `chat_localpart` of the `chat` scope, which only the chat's sign in is given. So this app decides what a user is called on the homeserver, and the homeserver never names one itself. A deleted user's `ChatUser` stays, without a user: that is what tells the sync to deactivate the account, and it keeps the localpart from ever being another user's.

## Chat spaces

A space is a `ChatSpace` row and its members `ChatSpaceMember` rows, kept by the sub-service in `src/services/chat/spaces/`. What its owners implement are two sub-contracts in `subservice/contract.ts`: `chatSpaceContract`, which every owner implements whole on the key `chatSpace` of its contract with an authorizer for each entry, and `chatSpaceNameContract`, the space's `update`, which only an owner whose spaces are not named after something else implements, on the key `chatSpaceName`.

A service that owns spaces gets its operations from `implementChatSpaces(fooContract.chatSpace, { purpose, ownershipCheck, authorizerData })`: `read`, `readMembers`, `destroy`, `addMembers` and `removeMembers`, and for the rooms of a space `readRooms`, `createRoom`, `updateRoom`, `destroyRoom`, and `addRoomMembers` and `removeRoomMembers` for a private room, each running its entry's authorizer and refusing a space that is another owner's, and under `internal` the sub-operation `create`, which it calls in the transaction that writes its own row, and `read`, `readRooms`, `readMembers`, `update` and `destroy` for its own server code. `implementChatSpaceName(fooContract.chatSpaceName, { ownsSpace, authorizerDataConfig })` gives `update`.

Only users with a `ChatUser` can be members, and `readAddableUsers` reads them a page at a time for whoever sets a space's members: the `users` field of its form that adds members reads from it, through its `readPage`, and not from the user list's own partitions, which show a former student to a user admin alone.

`SpaceAdmin` (`src/app/_components/Chat/SpaceAdmin/`) is where a space's rooms and members are managed, and `SpaceName` where it is renamed. It knows no owner: its forms are declared in `SpaceSubmitters.tsx`, and it is given the owner's client capabilities of `chatSpaceContract` as `capabilities`, which the owner's page steps down to, `ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace')`, and binds with the implementation params and the authorizer data of each entry, which `chatSpaceAuthorizerData` beside it gives from the owner's, all but that of `destroy`. `SpaceAdmin` mounts every form of them, and an owner's own members section put in place of its list, and `AddMembersPopUp` beside it is the pop-up that adds members, which reads those who can be added through the owner, `useAction(ClientCapabilities.under(capabilities, 'readAddableUsers'))`. An owner of the name gives `SpaceName` its client capabilities of `chatSpaceNameContract`. A form whose authorizer refuses renders nothing.

Who administers a space is never stored: the owner adds how its admins are read to `chatSpaceAdmins` in `admins.ts`, by its purpose, and the sync asks on every run. The owner may also name those a space has as members without anyone adding them, in `chatSpaceStandingMembers` beside it: the sync gives each a member row and takes none away, so one who is named no longer stays until they are removed.

## A space's notification channels

A space has two channels, `ChatSpace.mentionsNotificationChannelId` and `allNotificationChannelId`, with the purposes `CHAT_SPACE_MENTIONS` and `CHAT_SPACE_ALL`: one for the messages that mention a user and one for every other message in its rooms. Neither offers the weekly mail: mentions offer mail and push, and every other message push alone. They sit under the special channel `CHAT` (`src/services/chat/chatNotificationChannel.ts`) and are kept by `chatSpaceNotificationOperations` in `src/services/chat/spaces/notifications/`, which says once what a channel of each purpose is, as `channels` to `implementNotificationChannelsForPurpose`: the special channel it sits under, its description and the methods it offers. Making one is then `internal.createAsConfigured` with its name, as an event's channels are made too. The sub-service calls its `internal` operations: the channels are made with the space, renamed with it, and removed by the chat sync when it deletes the space's row.

A test makes a space with `createChatSpace` from `tests/chatSpaces.ts`, since a row made by hand has no channels.

## Hearing from the homeserver

The app is the homeserver's application service, so Synapse sends it every event in every room, at `/api/chat/appservice` (`CHAT_APPSERVICE_PATH`), signed with `CHAT_HS_TOKEN`. The route under `src/app/api/chat/appservice/` answers the transactions of Matrix's application service api and nothing else, and the proxy lets it through for a host that is no site's, since the homeserver asks by the app's name inside the cluster.

`chatAppserviceOperations.receiveTransaction` (`src/services/chat/appservice/`) keeps the messages as `ChatRoomMessage` rows, with who wrote, where and who is mentioned, and never what is said: those written in the rooms of the spaces by their room, and those written outside every space, in direct messages and the group rooms users make themselves, by the Matrix room they were written in (`standaloneMatrixRoomId`), since the app keeps no row for such a room. Everything else is let go: edits, and what is written in the room a space itself is or in a room being destroyed. A message that is removed before it is notified of is forgotten. Without the token set, nothing is taken, and production refuses to start on the development token.

The chat sync then makes a notification of each kept message (`notifyOfMessages` in `src/lib/chatSync/messages.ts`): one that mentions someone goes in the space's channel for mentions, to those mentioned, and any other in its channel for every message, to the others in the room. It asks the homeserver who is in the room, so nobody outside it is notified, and the one who wrote never is. A mention of the whole room counts only from one the room's levels let mention it, which is a moderator, and is any other message otherwise.

A message is notified of within the hour or not at all: one that keeps failing, and what piled up while the homeserver or the worker was away, is let go. A notification says who wrote and where, and leads to the user's chat page.

Outside the spaces there is one channel for everything, the special channel `CHAT_DIRECT_AND_GROUP` under `CHAT` (`src/services/chat/directAndGroupNotificationChannel.ts`), which offers mail and push. What one user wrote in one room since the last run is one notification there, to the others in the room and to those invited to it, since one who is written to for the first time is not in the room yet. The bot is in no such room, so the sync reads it as an admin of the homeserver (`readStandaloneRoom`). A room of two without a name is a direct message, "skrev til deg", and any other a group.

## A committee's chat space

A committee may have one space, `Committee.chatSpaceId`, kept by `committeeChatSpaceOperations` in `src/services/groups/committees/chatSpace.ts`. An active admin of the committee or `COMMITTEE_ADMIN` creates it, destroys it and manages its rooms and members. It is named for the committee and follows its name, and is destroyed with it. Its standing members are the committee's active members and its admins the active admins (`chatSpaceRoles.ts`), so a new member is in the space and a new leader moderates its rooms without anyone touching the chat. A membership that ends takes nobody out: they stay until they are removed on the committee's chat page.

That page is `/committees/[shortName]/chat`: it binds the committee's client capabilities of the space, `ClientCapabilities.under(committeeClientCapabilities, 'chatSpace')`, once, mounts `SpaceAdmin` with them for the rooms, and shows the people the committee's own way in its `membersSection`, `ChatSpacePeople`, given the same capabilities, with the sub-service's `AddMember`, `RemoveMember` and `AddMembersPopUp`.

## Manual chat spaces

A space that is no committee's is a manual one, kept by a service of its own, `src/services/manualChat/`, which implements the chat spaces as the committees do. `MANUAL_CHAT_SPACE_ADMIN` creates, renames and destroys them and picks each space's admins, the `ManualChatSpaceAdmin` rows. An admin sets the space's members and rooms and moderates its rooms, and changes nothing else about it.

The spaces are listed and made at `/admin/chat-spaces`, and one is managed at `/admin/chat-spaces/[spaceId]`, which mounts `SpaceName` and `SpaceAdmin`, each given the service's client capabilities of its sub-contract, `ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpaceName')` and `'chatSpace'`, the space's bound with its admins for the authorizers, and beside them who the admins are, which `AddUsersPopUp` picks with the service's own `addAdmins`. That page is guarded by the service's own authorizer and not by the admin navigation, since a space's admins need hold no permission. A user finds the spaces they are an admin of on their own chat page.

## A user's chat page

`/users/[username]/chat` is theirs alone: a link to the chat client, whose origin is `CHAT_CLIENT_URL` (`chatClientOrigin` in `src/services/chat/constants.ts`, left unset there is no link), their subscription to the `CHAT` channel and to the one for direct messages and group rooms under it, and the spaces they are in (`chatUserOperations.readSpaces`), each with their subscription to its two notification channels, all set with the same `UpdateNotificationSubscription` as on the notifications page. Neither channel is given a subscription when someone joins a space: both follow the channels above, so a user who wants nothing from the chat turns the `CHAT` channel off with its sub-channels.

## The chat sync

The operations only write rows. The `chat` worker runs `syncChat` (`src/lib/chatSync/`) every 15 seconds, which makes the homeserver follow, so code changing a user's name, a space or its members leaves the homeserver to it. It runs when `CHAT_HOMESERVER_URL`, `CHAT_SERVER_NAME`, `CHAT_AS_TOKEN`, `CHAT_MAS_URL` and `CHAT_MAS_CLIENT_SECRET` are set (`constants.ts`). `sync.ts` is the run: the accounts (`accounts.ts`) and then the spaces (`spaces.ts`).

For a space it reads what the rows want and what the homeserver has, and `planSpaceChanges` in `spaceChanges.ts` turns the difference into a list of changes, which touches neither the database nor the homeserver. `client.ts` is the homeserver as the app acts on it, and `Homeserver` there is what the sync asks of it, which the tests answer with `tests/fakeHomeserver.ts`. A change the homeserver refuses does not stop a run: the rest is done, and the run throws at its end naming what was refused.

## What the sync does and leaves

An account gets its user's name, and a deleted user's account is deactivated. A space is created, named, given the members of its rows who have an account and are not archived, and emptied of anyone else.

A room of a space is a `ChatSpaceRoom` row: the sync creates it as the bot, names it, lists it in the space and destroys it when the row is marked destroyed. The members of the space let themselves into its rooms, and whoever is in one without being in the space is taken out. An invitation counts as being in: the sync invites and then joins as the user, and takes back an invitation whose join failed once its holder is not to be there. A room that is destroyed is closed to the space's members before it is emptied.

A private room (`ChatSpaceRoom.isPrivate`, chosen when it is made) is the exception: only those picked for it, its `ChatSpaceRoomMember` rows, are in it, the sync puts them there, and nobody else is shown it. A member removed from the space loses those rows with the membership.

The space's admins hold `ROOM_MODERATOR_LEVEL` in its rooms, which removes what others wrote and pins messages. Every other change to a space or a room of one is the bot's, so nobody adds, removes or renames a room in the chat itself.

Direct messages and group rooms outside the spaces are their makers' and the sync leaves them alone. It does not set pictures yet.
