# Notifications

A notification goes out in a channel, to those who subscribe to the channel, by the methods each of them has chosen, such as mail,
push or their feed. The channels form a tree, and a user who has chosen nothing for a channel follows the one above it. The service is
`src/services/notifications/`, and the workers `notificationMails`, `notificationPushes` and `notificationFeeds` of
`src/workers/definitions.ts` send what is waiting.

What a channel is for is its `NotificationChannelPurpose`. A special channel belongs to a service, see
[Special things](services/special-things.md), a manual one is made on the admin pages, and those of an event or of a
[chat space](chat.md#a-spaces-notification-channels) come and go with it.

## What a new user has on

**What a new user has on is said once**, for each method, by `onForNewUser` in `notificationMethods` in
`src/services/notifications/constants.ts`. They get it as a subscription to ROOT, the top of the tree, so it holds for every channel
until they choose for themselves. Whatever creates a user calls `subscribeNewUser` of
`notificationSubscriptionOperations.internal` in the same transaction.

A change there is only for those created after it. Those who are users already need a migration. One with no subscription up the
whole tree has every method off.

## Who has access to a channel

**Who has access is said once per purpose**, in `accessOfPurpose` in `src/services/notifications/channels/access.ts`, as a filter
on users. A new purpose does not compile without it.

- A special channel answers with the `access` its owner gave it.
- The channels of an event are for those who may see the event or are registered for it.
- Those of a chat space are for its members.
- A manual channel is for those who pass its [visibility](visibility.md), `NotificationChannel.visibilityId`. Null is every user,
  and so is a visibility with no requirements. `create` and `updateVisibility` of `manualNotificationChannelOperations` set it, from
  the admin pages.

The one filter decides three things: which channels `notificationSubscriptionOperations.readChannels` gives,
who may subscribe, by the `hasChannelAccess` the authorizer of `update` takes, and who is sent what goes out in the channel, in
`recipientsWhere`. A subscription is kept when access is lost, and sends nothing until it is back.
`NOTIFICATION_ADMIN` may save one for a user without access too, which sends nothing either.

A channel does not take the access of the one above it, so say it for each.

The exception is a purpose marked `reachesNamed`, the info channel of an event. A notification there that names its users reaches
them without access too, since one who is removed from an event is told of it once the registration that gave access is gone.

## A new release

**The app announces its own release**, in the channel `NEW_RELEASE`, which the versions service owns. Nothing outside calls in,
neither the release workflow nor the deploy.

The worker `newRelease` runs `announceCurrent` of `versionsOperations.internal`. It reads the version baked into the
image, see Versions in `deploy/README.md`. Once the site serves it, it is recorded in `AnnouncedVersion` and, when it is newer
than any that has run here, the notification is made, in one transaction. A version that is in the table is never announced again,
so neither a restart nor a second worker tells of it twice.

Newer is by when the versions were released. So a rollback announces nothing, also to a version that never ran here, and neither
does the very first version, which has none before it to be new against. An image with no versions, as in development, announces
nothing.

**It is announced when the site serves it**, not when the worker starts, since the worker runs the new image before the app does.
The worker asks the app at `APP_INTERNAL_URL` for `/api/version`, `servedVersionAsks` times and each on a connection of its own,
because old and new pods answer side by side during a rollout. One answer that is not the worker's own version, or none in time, is
not yet: nothing is recorded, and the next tick asks again. So a rollout where no new pod becomes ready is not announced. One stuck
halfway may be, by chance, once in about a million ticks. A release that a newer one replaces before a tick has seen it served is
never announced. Without `APP_INTERNAL_URL` nothing is announced or recorded, and the worker warns of it once as it starts.

## A user's feed

**The feed** is a method beside mail and push that keeps what it is sent on the user's own page, `/users/[username]/feed`. The
sub-service is `src/services/notifications/feed/`.

Its worker makes a `FeedItem` for each recipient (`feed` of `immediateMethods` in `methods/dispatchQueue.ts`). The item holds
no text. It is read from the notification, so the items go when the notification is deleted.

The channels of the chat do not offer the feed.

An item is unseen, seen or archived by its times, `seenAt` and `archivedAt`. An archived one is always seen, which the check
`FeedItem_archived_seen_check` in the database holds it to.

Archiving an item does not refresh the page, since that would start the list over. `FeedList` refreshes once it is left,
or, when the save is still under way then, once it is saved. The refresh empties the router's cache, so that
the browser's back does not show what was archived.

### The corner

The newest of what a user has not seen shows in the corner of every page but the feed itself, with how many more there are, by
`FeedCorner` (`src/app/_components/Notifications/FeedCorner.tsx`) in the root layout. One who is not signed in as a registered user
has none.

The browser reads it on each navigation, on return to the tab and after one is closed, since the root layout is not rendered again
between pages, and so no page waits for it.

Its place below the bar is a fixed distance written there, one for the career site and one for the other two. Nothing measures the
bar, so change the distance with the height of a bar or the banner of the career site.
