# Concurrency

Pick the simplest mechanism that satisfies the requirement, from the top of this list down - never
reach for a stronger one "just in case" once a simpler one already works.

| Requirement | Mechanism |
|---|---|
| An invariant the database can enforce directly (uniqueness, a foreign key, a `CHECK`) | A database constraint, not application logic |
| A single read-modify-write that can be expressed as one statement | An atomic SQL statement, not a separate read then write |
| Protecting specific existing rows for the rest of a transaction | A row lock (`SELECT ... FOR UPDATE`) |
| Coordinating work or a logical resource with no row to lock | An advisory lock (`takeAdvisoryLock`/`takeAdvisoryLockOnId`, `src/lib/advisoryLocks.ts`) |
| Correctness depends on the relationship between several reads and writes, not just on protecting individual rows | A stronger isolation level (`SERIALIZABLE`), possibly alongside row locks |
| Keeping two related writes consistent with each other | One database transaction, with the right constraints |

- Keep transactions short: locks are held until the transaction ends, and a long transaction increases
  contention for everyone else.
- Retry correctly: handle a serialization failure (Postgres `40001`) or a deadlock (`40P01`) by
  retrying the whole transaction where that is the right response, not by surfacing it as a user error.
- Acquire multiple locks in a consistent order (e.g. ascending id) to avoid deadlocks.
- A row that rows inserted earlier in the same transaction refer to is locked with `FOR NO KEY UPDATE`, as
  `ledgerTransactionOperations.advance` locks the debited accounts. The foreign key of an inserted row holds
  a key share lock on the row it refers to, so of two transactions that have each inserted one and then ask
  `FOR UPDATE`, each waits for the other. `FOR NO KEY UPDATE` lets the key share lock be and still keeps the
  two apart.
- Whatever writes a user's Omega level or admission trials takes `lockUserLevel` first, see
  [The Omega membership level](../architecture/groups.md#the-omega-membership-level).

## An act sent twice

A request whose answer is lost may be sent again, by the browser, a proxy, a kiosk or a user pressing again, and would then be done again. An entry whose act must be done once however often it is sent, as both entries of the shop's purchase, says `retryGuard: true`, and beside it `result`, the schema of what its operation gives: a `z.object` of plain data, numbers, strings, booleans, `null` and lists and objects of them, which the compiler holds the operation's body to. A `Date`, a `bigint`, a `Decimal` and a key that may be left out are refused there, since JSON does not keep them as they are given; a date is given as a string.

Its caller makes a key for each act and sends it with every try: a declared form and a call by hand in the data argument, `{ data, retryKey }`, from `retryKeys()` in `src/lib/retryKey/`, which keeps one key while the values sent are the same, a file being the same only as itself, and forgets it once the act has succeeded, and the caller of a route in an `Idempotency-Key` header, as the kiosk is to for a purchase, with a key that is new for each purchase it means.

`useAction` sends none, and the compiler refuses it such a capability, also one that is bound.

The operation layer (`src/services/retryGuard.ts`) claims the key in `RetryGuard`, unique on the entry's name, the caller and the key, in the operation's own transaction, after the authorizer, the ownership check and `beforeRun`, so a try is answered only for one who still passes them. A second try of the key waits there until the first commits or rolls back. `afterRun` is part of the act, so it runs once for a key too.

A try whose key an act has committed is answered with what that act gave, read back with the schema, and the first try is answered the same way, so a result that would not read back fails the first try. The same key with other params or data is refused as `DUPLICATE`. A failed act rolls its claim back with it, so a refusal is never kept.

The compiler holds such an entry to `transaction: 'RUNS_IN'` and to data of plain data and files, which the key is held to. Of a file that is its name, size and type. Its content is not read, since the key alone says that it is the same file.

A sub-operation whose work takes longer than a transaction may last, such as an upload, does that work in `beforeTransaction`, which runs after the authorizer, the ownership check and `beforeRun`, and before the transaction opens. What it gives is handed to the body as `prepared`. It is not run for an act that is done already, but two tries at once may each run it, and only one of them runs the body. So what it does must do no harm when nothing follows, as a stored file no row refers to, which the store destroys. See `uploadManyImages` in `src/services/images/subservice/implement.ts`.

The authorizer, the ownership check and `beforeRun` of such an operation are not run again in the transaction. What they read may have changed when the body runs, and a lock one of them takes does not hold there, so what must hold in the body is checked or locked in the body. Called in a transaction of the caller's, all of it runs in that one.

An action refuses a guarded call with no key from a session that is someone's; a route runs it unguarded, and so does a session of no one, whose call the authorizer answers as before, and server code, which passes no key. An entry that does not ask meets none of it. The `retryGuards` worker forgets an act once it is older than `retryGuardKeptMs`.
