# The caches

What was read may be remembered, for the render under way by the local cache, and across requests by the shared cache.

## The local cache

**The local cache** is no part of the context an operation [inherits](sub-operations.md#operations-inside-operations). `LocalCache`, in `src/lib/localCache.ts`, remembers what was read, so what a render asks for many times is read once. No operation and no page says anything about it: it follows from `read`.

### Who puts one in force

`LocalCache.forRender()` is the cache of the render under way, which React's `cache` keeps for one render and never past it. A server capability calls its operation `during` it, which puts it in force for the operation and all it calls, and nothing else puts one in force. So an action, a route, a worker, the seeder and a test read every time. Outside a render `forRender()` remembers nothing, also for a server capability called there. Nobody makes a cache with `new`.

### What a read is answered with

**A read**, which is an operation that says `read: true` or a forward, asks the cache in force, `LocalCache.inForce()`. A call of the same operation with the same params and implementation params, for the same session, all compared by value, is answered with what the first gave, a refusal too, and neither its authorizer nor its body runs again. Internal calls are remembered apart from entered ones. Both callers get the same object, so an answer is not changed in place. A call whose client is a transaction asks no cache, since it may read what was just written there, and neither does one with another client than the app's own, which may be of another database.

### The tables of an answer

**An answer is kept with the tables its read read**, and a write makes unusable the answers of the tables it wrote and no others. Nothing is declared for it: the Prisma client is watched (`src/prisma/tableWatch/`). `tablesOfQuery` names the tables of every call from its model and args, with the relations it reaches and what the database does by itself on a delete or a change of a key, which it knows from the table map `prisma generate` writes to `generated/table-map/`. A read has the tables of every read it called too, also one the cache answered.

Nothing is emptied at a write: the writes are counted, a table keeps the count at its last write and an answer the count from when its read began, so a write that ends while a read is under way makes its answer unusable.

A write is told to the cache in force where it is awaited, also one made with `prisma` outside every operation. One in a transaction is told when the transaction has ended, also when it was rolled back, and to the cache in force where the transaction was opened. So a transaction opened outside every cache, with an operation handed its client inside one, tells that cache of no table. No render opens one so, since a server capability takes no client and only the operations it calls open transactions.

### What is no read

**What is no read** runs with no cache in force, so it reads what it wrote, and the cache in force where it was called is told of each table it writes. When it ends, also by throwing, the answers that read no table are unusable too, such as one from Stripe or a file, since no table would ever make them so, and with them an answer whose read asked for such a read, also where it asked for it through what is no read, since a read run with no cache in force is watched too. So `read: false` is what tells the cache of a write the watcher cannot see, such as one to another system.

A read that repairs makes the cache forget only when it does repair, since the repair is an operation that is no read, and the read's own answer is then unusable too, since the repair writes the table it read.

### What the watcher cannot see

A read that queries the database and reads another system in one body is kept by its tables alone, so what is read from another system is a read of its own, which the read that needs it calls.

Raw SQL names no table: an answer whose read ran `$queryRaw` is given until the next write or the next end of what is no read, and `$executeRaw` makes every answer unusable. `$queryRaw` is taken to write nothing, so raw SQL that writes, also one that returns rows, is sent with `$executeRaw`. A Prisma promise sends its query where it is awaited and not where it is made, so a read awaits its queries itself and hands back none it has not awaited.

What another process or connection writes to our own tables while a render is under way is not told, so the render goes on with the answers it has, and the next render reads anew. A foreign key or a trigger added by hand in a migration is not in the table map, which is made from the Prisma schema.

Every test run holds every call of the client against the SQL it sent (`tests/tableWatchCheck.ts`), so a table `tablesOfQuery` misses, or a `$queryRaw` that writes, fails the test file that sent it, unless a call beside it names the table or is of raw SQL, which hides the miss. It sees only what a test sends, and not what sends no SQL, such as a cascade, which `tests/prisma/tableWatch.test.ts` follows by the foreign keys of the database.

### What is no operation

**What is no operation** is not remembered, such as a plain function that reads through the client, also when an operation calls it. A read that several operations of one render ask for is therefore better a sub-operation, as `readEventAccess`. Some plain functions that read remain, as `resolveAccountOwnership` of the ledger accounts, and are run again by each operation that asks.

### The session

**The session** is asked for by name, by `RenderCacheServerSession` alone, `LocalCache.forRender().remember(key, read)` with a `LocalCacheKey`, a constant that holds the answer's type. Its keys say `outlivesWrites`, so no write in a render makes it read the session again. See [Calling services](../../frontend/calling-services.md#the-session-of-a-render).

A service may ask the cache in force, and eslint refuses it `forRender`.

## The shared cache

**The shared cache** remembers across requests. A read that says `shared: true` beside `read: true` is also kept in `SharedCache`, in `src/lib/sharedCache.ts`, the one of the process. `shared` does not compile on what is no read, nor on a forward. `instrumentation.ts` begins one when the app starts, and with none begun nothing is shared, as in the seeder and a test. A test that is of it begins one, and eslint refuses a service to.

### Which reads say it

One whose answer is the same whoever asks, and which much asks for and little writes: the default permissions, the standard images, the special cms images, links and paragraphs, and the special social icons. The body of a read is handed nothing of who asks but the filter of its authorizer, and a call handed a filter is not shared.

### What a call does

It asks the local cache in force first, with whom the call is for in what is asked. On a miss its authorizer, its ownership check and `beforeRun` run, and then the shared cache is asked, which is not told whom the call is for, so one who may not read is refused also when the answer is kept. On a miss there the body runs, with neither cache in force, since the request's may answer from before a write another request has made, and the shared one with what is a minute old already.

An answer is kept by the name of the operation's entry, so each owner's implementation of a sub-operation and its internal calls are apart, and by its params and implementation params. No two shared reads are made of one entry: the second is refused in a test run and logged as an error in production. What is kept is the answer serialized with `v8.serialize`, a date as a date, and everyone is given a copy.

**What is not shared**: anything in a transaction, with another Prisma client than the app's own or while what is no read runs, an answer that read no table, tables that cannot be told or another system, a failure, and what is no plain data, such as a class instance, which is warned of.

### How long an answer is given

Until the cache is told of a write to a table it read, by a page, an action, a route or anything else in the process, and for `SHARED_CACHE_TIME_LIMIT_MS`, a minute, at most. A write is done for its caller once the cache is told of it.

### Redis

**With `REDIS_URL` set** the cache is a `RedisSharedCache` (`src/lib/redisSharedCache.ts`): the answers and the count of writes are in Redis, so every pod of the app shares one, and a write in one is told to all. The worker begins one that only tells of its writes, and neither asks nor keeps. An answer is kept under the build that read it, from `.next/BUILD_ID`, so a release gives no build another's answer, and outside production under `development`. The count of writes is every build's.

**Without it** each process of the app has a `MapSharedCache` in its memory, of the `SHARED_CACHE_SIZE` most recently used answers, and the worker has none. A write by the worker or by another pod is then seen when the minute is out. Until then a form that is filled from the older answer can save the older value back over the newer one, so an installation of more than one pod of the app keeps `REDIS_URL` set.

**When Redis is away**, or slower than `SHARED_CACHE_REDIS_TIMEOUT_MS` for one call, of which a miss makes two and a write one, it is logged once, and that process neither asks nor tells it until it does again what a request asks of it, so its reads go to the database and no request waits or fails. It is tried again in the background.

Before it is asked again after a write it missed, and on every new connection, it is told of a write to tables that cannot be told, so no answer from before is given. Until then the other processes may give an answer from before that write, for the minute at most, and a form that is filled from it can save the older value back over the newer one. A `REDIS_URL` that cannot be read as a url, or that has a `#` or a `?` in it, is logged with no part of it, and is as Redis away for good.

### What the minute is for

**What the minute is for** is what the cache is not told of: a write by hand, by the seeder or by a migration, a read whose answer changes with the clock, and what is said above. So what is kept longer than the minute is not made from a shared answer: the session tokens read the permissions with `SharedCache.withNoneInForce`. The first view after a quiet minute asks somewhat more statements than without the cache, since each shared answer is filled with neither cache in force and so reads for itself what the others read too, and the views after it ask fewer.
