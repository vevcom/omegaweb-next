# Background workers

Work that runs outside requests lives in `src/workers/`:

- **`definitions.ts`** is the list of the workers, each as `{ name, intervalMs, tick }` with a comment on what it does. What a worker does, in what order and how often is decided there, but for the workers of the store, which bring their own.
- **`types.ts`** holds the `Worker` type that shape follows and `WorkerName`, the names `main.ts` accepts.
- **`main.ts`** is the entrypoint of the `worker` compose service (`npm run worker`). It runs the workers side by side in one process: the loops, the wait between ticks and shutting down on SIGTERM/SIGINT. Naming workers as arguments (`tsx src/workers/main.ts images`) runs only those, so one can be moved into a container of its own from compose alone.

While no tick is stuck, `main.ts` says every half minute that the workers are alive: in a file, for the liveness probe, and in the database, for [the status of the site](status.md#the-workers).

Nothing outside `src/workers/` is called a worker, except the workers of the store, which `definitions.ts` mounts as they are: the `worker` every `implementStore` returns and `untrackedStoreFilesWorker`. See [The store](store.md).

- **Services** export the units of work, named for what they do, next to the domain logic they use, such as `processNextImage` in `images/subservice/processingQueue.ts`. The two syncs are in `src/lib/`, `mailServerSync/` and `chatSync/`.
- A unit of work that handles one item at a time returns `true` when there may be more waiting, so the worker comes straight back instead of waiting out its interval.
- The `mail` worker keeps the mail server in step, see [Mail server sync](mail-server-sync.md).
- The ledger sweeper is the ledger's common failure path. It cancels stale PENDING transactions, reimburses succeeded payments no transaction claimed, and flags what it can't fix for admins at `/admin/ledger-review`. Code using the ledger leaves these cases to it instead of handling them itself.
