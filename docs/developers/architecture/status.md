# The status of the site

`/api/status` lists what there is to know of the site, and each entry is asked by itself, such as `/api/status/database`. A
service declares its entry, the status service serves them all, and nothing else has to know which there are.

The address speaks the protocol of the status service, [vevcom/status](https://github.com/vevcom/status), which watches it and shows a
page. Its docs say what the protocol is and what its library offers. The library is the package `@vevcom/status`, packed in `vendor/`.
To move to another version of it, run `npm run library:pack` there, put the file in `vendor/` in place of the one that is there and
install it by its path.

## Declaring an entry

A service has a `status.ts` beside its contract, made with `defineStatus`:

```ts
export const chatStatus = defineStatus({ name: 'chat', title: 'Chat' }, checksOf({
    homeserver: urlAnswers({ isUsed: chatIsManaged, base: chatServer.homeserverUrl, path: '/_matrix/client/versions' }),
    signIn: urlAnswers({ isUsed: chatIsManaged, base: chatServer.masUrl }),
}))
```

Add it to `src/services/status/declarations.ts`, which a test holds to be every one there is. The database, the shared cache
and the workers belong to no service, so `src/services/status/status.ts` declares them.

An entry has one of the few types of the protocol. `checksOf` makes one that says whether something works, with a part for each thing
the service depends on. An entry with something else to tell, as the version, is written out with its `type` and `read`.

- **What is not used is `unused`.** `isUsed` goes by the same constant as the code that uses the thing, so development without a chat
  does not say that the chat is down.
- **A check is cheap and changes nothing**, since it is asked again and again. It sends no mail, calls no Stripe and writes no row. It
  asks another server without a login, since a wrong password asked with again and again may get the app banned there.
- **Its error holds no secret**, such as the url of Redis with its password, since it is shown to whoever has the role.
  The database's says the kind of the failure alone, and the log has the rest.
- **A check that does not end**, as a query of Prisma, is down after its limit and waited for again the next time, so that such calls do
  not take every connection. Where the network drops a connection without a word, it is therefore down until the system gives the
  connection up, which may be minutes after the database is back.

An entry is for those with the role unless it says `access: 'open'`, which it does only when anyone may know what it says, as the version.
Of a check that is open anyone is told the state, and the parts are still for them. The status service shows anyone the title
of every entry and whether it works, so a title holds nothing that is secret.

## Who may ask

A user with the role `STATUS_READ_DETAILS`, or whoever has the key, is listed every entry and may ask them all. The role is
[a special one](authentication.md#special-roles), which those with the permission `STATUS_ADMIN` always have and give to groups. Anyone
else is listed and may ask those that are open, and is not told that there are others.

**The key** is for the status service, and for the day nobody can sign in. It is `STATUS_KEY` in the
environment, sent as `Authorization: Bearer <key>`. A wrong key is refused, also for what is open, and so is an
`Authorization` header with no key in it. Without it set there is no such key, and
production does not start with one that is short enough to guess.

Reading a session takes the database. While it refuses connections, whoever is signed in is answered as a visitor, and
with one that hangs they wait, so the key is the way in then. The groups of the role are therefore not read for
whoever gives a key. Another route that takes a key does as `statusSession` in `src/app/api/status/statusCaller.ts`, since
`ServerSession.fromNextAuthSession(null)` reads the default permissions from the database.

```bash
curl http://omegaweb.localhost:3000/api/status/database -H 'Authorization: Bearer <key>'
```

## The status page

The status service shows anyone whether each entry works. To see why one does not, a visitor signs in through
[the provider](authentication.md#the-clients-and-the-scopes), which knows the page as the client of `STATUS_PAGE_URL`. The claim
`roles` tells it what the user may do there: `STATUS_READ_DETAILS` shows them why, and with `STATUS_WRITE_NOTICES` they may write
notices that anyone is shown, such as of planned work. So the page knows no permission of ours, and whoever loses a role keeps what
it gave them there until their sign-in there ends. The page has a key of its own for the day nobody can sign in here.

## How often an entry is read

`defineStatus` keeps the answer of an entry for a few seconds, in the memory of the process, and those who ask while it is
being read wait for the same one. So however often it is asked, each pod reads it once in that time. It
is not kept in [the shared cache](services/caches.md#the-shared-cache), which keeps no answer from another system, and which
is itself one of the things asked about.

## The workers

The web pods cannot read the file the [workers](workers.md) keep for their liveness probe. So the workers also write the time
to the one row of `WorkerHeartbeat`, as often and under the same condition. They are down when it is older than
`workerHeartbeat.silentLimitMs`. The row is of the process that runs, so if workers are moved to a container of their own,
each process needs a row of its own.

## The probes ask for none of it

The probes in `deploy/base/app.yaml` ask `/api/health`, which answers `OK` whenever the app does. If they asked for the
database, Kubernetes would take every pod out of the service while it is away, and `/api/status` and the key
with them, on the day they are for. A rollout still does not reach a database it cannot use: the migrate job runs first
and stops it, see [What a deploy runs](../database/migrations.md#what-a-deploy-runs).
