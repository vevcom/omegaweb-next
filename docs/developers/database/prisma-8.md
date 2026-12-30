# Prisma 8 beside Prisma 7

The services move from Prisma 7 to [Prisma 8](https://www.prisma.io/docs/orm/reference/orm-client) a few at a time. Until all have,
both clients are in the app, on the same database and in the same transactions.

## How a service is written

An operation is handed the client of Prisma 7, as before, and asks for the one of 8 that stands where it does:

```ts
import { prisma as root } from '@/prisma-pn-client-instance'

/** Includes the image a flair is shown by. */
const withImage = prisma8Of(root).orm.public.Flair
    .fragment(flairs => flairs.include('image', image => image.select('id', 'alt')))

export const flairOperations = {
    readAll: defineOperation(flairContract.readAll, {
        read: true,
        operation: async ({ prisma }) => {
            const { Flair } = prisma8Of(prisma).orm.public
            const flairs = await Flair.with(withImage).orderBy(({ rank }) => rank.asc()).all()
            return flairs.map(flair => linked('Flair', flair))
        },
    }),
    update: defineOperation(flairContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.Flair.whereUnique({ id: params.flairId }).updateFirst(data)
        ),
    }),
} as const
```

`prisma8Of` is in `src/prisma/prisma8/bridge.ts`. Given the client of a transaction, it gives one in the same transaction, so a
service that has moved and one that has not can be called in one transaction and are committed or undone together. It knows the
app's own client and those of the transactions it opens, and throws for any other.

- **What is read of a model is written once.** Used by another service, or included from another model, it is a fragment named
  `with…`, in a server-only file in the folder of the service that owns the model, made on the app's own client. `.with(fragment)`
  comes right after the model, before `select` and the filter. Used by one service from the model itself, it is a function of the
  client below the operations, which takes `PrismaPossibleTransaction<false>`.
- **An equality goes in `where({ … })`, any other condition in a `.where(({ endDate }) => endDate.gte(now))` of its own.** `and` is
  for inside an `or` or the filter of a relation. `in([])` matches nothing, so an empty list needs no check.
- **Which rows a session may see** is `levelPassedBy` in `src/auth/visibility/passedBy.ts`, given the memberships the authorizer of the
  list hands over.
- **A page of a list** is read as [Paging](../frontend/paging.md) says, and `expectToGoOn` tests that the next one goes on.
- **A row is locked** with `forNoKeyUpdate()`, which lets others write rows that refer to it.
- **The number of rows of a relation** is `.include('lockers', lockers => lockers.count())`, and of the model itself
  `.aggregate(aggregate => ({ trials: aggregate.count() }))`. `combine` reads one relation in several ways at once.
- **A write whose rows are not used** is `updateAndCount`, `deleteAndCount` or `createAndCount`, which takes
  `{ onConflict: 'skip' }` for rows that may be there already.
- **A row that is read and then written** is one constant, `const flair = Flair.whereUnique({ id })`, for both
  `flair.select('imageId').firstOrThrow()` and `orNotFound(flair.updateFirst(…))`.
- **The tests** that a missing row is refused use `expectNotFound`.
- **The rest** is in the guide of the package itself,
  `node_modules/@prisma/orm-postgres/skills/prisma-8/references/queries-postgres.md`.

## What differs from Prisma 7

- **Send the calls in a transaction one at a time.** Prisma 8 refuses another call while a write of several statements is under
  way there, so no `Promise.all` around such writes. A call of Prisma 7 must not run beside one either: it is not refused, but
  lands in the savepoint of that write and is undone with it if it fails.
- **A transaction inside another has no Prisma 8.** `prisma8Of` throws for the client that `tx.$transaction(...)` gives. The
  array form, `$transaction([...])`, takes no call of Prisma 8 either: make it a callback when its queries move.
- **What a failed write leaves.** After one of a single statement nothing more can be sent in the transaction, as with Prisma 7. One
  of several statements goes back to its savepoint, and the transaction can go on.
- **Raw SQL that writes ends in `.affectedCount()`.** Raw SQL that returns rows is taken to write nothing, so the caches are not
  told of it. A read with a raw fragment in it is not kept in the shared cache, since nothing says which tables it reads.
- **A write of one row goes in `orNotFound`,** as in `orNotFound(….whereUnique({ id }).deleteFirst())`, since Prisma 8 gives null
  when there is no such row and Prisma 7 threw. ESLint refuses one outside it. Where a missing
  row is no error, use the forms that count.
- **On a table without a primary key, some writes throw,** which the types do not show, since Prisma 8 has nothing to find the
  one row by: `updateFirst`, `deleteFirst`, and any write with an `include`. A `@@unique` does not help, since Prisma 7 makes it
  an index. Use `updateAll`, `deleteAll` or the forms that count, and read a related row after the write.
- **A row read with a relation the schema requires goes through `linked`,** as in `linked('Dot', dot)`, since Prisma 8 types a row
  included with a callback as one that may be missing. One call is enough for all the row includes, however deep, but it does not
  look into what `combine` gives. Once a relation is made optional, the code that takes its row for granted no longer compiles.
- **An optional equality is `.with(optionalFilters({ type }))`,** which leaves out what is undefined, as Prisma 7's `where` did. Any
  other optional condition is `.with(rows => value !== undefined && rows.where(…))`.
- **A value that is `undefined` is left out of a write,** as with Prisma 7: an update leaves the column as it was, and a create
  takes its default. One difference: when every value is `undefined`, `updateAndCount` sends nothing and counts zero.
- **A list of values may be read as null,** where no one has written it, as `ApiKey.permissions`. Prisma 7 gave an empty one.
- **A `limit` with no order takes whichever rows the database gives.** Prisma 7 ordered a `take` by the primary key, so say it:
  `.orderBy(({ id }) => id.asc())`.
- **It orders by no boolean.** Sort by it in code once the rows are read, or by another field.
- **`connect` leaves the `updatedAt` of the row it connects as it was,** where Prisma 7 set it when the key is in that row. Write the
  foreign key instead. `create([])` in a relation throws: return an empty array from the callback.
- **`whereUnique` takes only the primary key,** also where another field is unique, and throws only when run. Use
  `where({ name })` with `first`.
- **`updateFirst` found by anything but the primary key is several statements,** so it cannot go in a `Promise.all` in a transaction.
  `updateAndCount` is one.
- **A row that may be used once is taken in one statement** by `where({ codeHash }).deleteAll().first()`, which gives the row it
  removed, or null.
- **An increment is SQL:** ``updateAndCount(({ rank }, { fns }) => ({ rank: fns.raw`${rank} + 1`.returns('pg/int4@1') }))``.
- **The types of a service** are made of `Models`, `Shape` and `Only` from `src/prisma/types.ts`. A function of a row takes
  `RowOf<typeof withExpansion>`, what that fragment, or function of the client, reads,
  and one of the fields in a condition `FieldsOf<'Membership'>`.
- **A day is read as text,** `'2026-12-29'`, where Prisma 7 gave a `Date`.
- **A large read that is run often is prepared once** with `prepare`, since Prisma 8 builds its statement anew on each call, which
  can take longer than the answer. What is prepared runs on `preparedOn(prisma)`, in the transaction of `prisma` if it is one.
- **An error of the database means the same from both.** `prismaErrorCodeOf` in `src/prisma/errorCode.ts` gives the code of
  Prisma 7 for either, and the ServiceOperation system turns it into the same `ServiceError`. A `catch` asks it for the code,
  never for `PrismaClientKnownRequestError`, which Prisma 8 does not throw.
- **A `catch` of a missing row becomes a check for null** when its write moves. `updateFirst` and `deleteFirst` give null where Prisma
  7 threw `P2025`, so the `catch` is never reached.

## How the two share a transaction

The two take their connections from one pool. Prisma 7 begins and ends every transaction, and one of 8 is opened inside it on the
same connection, whose own `BEGIN` and `COMMIT` are not sent (`src/prisma/prisma8/loan.ts`). So a call of 8 costs the trips to the
database it would without 7, and no more. Outside a transaction it first sends an empty statement to a connection that sat idle for
more than a second, to ask whether it is alive, which Prisma 7 does not. When Prisma 7 ends a transaction, also because its time ran out, the client of 8 in it
is refused from then on, since the connection is on its way to another request.
