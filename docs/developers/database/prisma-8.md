# Prisma 8 beside Prisma 7

The services move from Prisma 7 to [Prisma 8](https://www.prisma.io/docs/orm/reference/orm-client) a few at a time. Until all have,
both clients are in the app, on the same database and in the same transactions.

## Querying with Prisma 8

An operation is handed the client of Prisma 7, as before, and asks for the one of 8 that stands where it does:

```ts
operation: async ({ prisma, params }) => await prisma8Of(prisma).orm.public.Flair.whereUnique({ id: params.id }).first()
```

`prisma8Of` is in `src/prisma/prisma8/bridge.ts`. Given the client of a transaction, it gives one in the same transaction, so a
service that has moved and one that has not can be called in one transaction and are committed or undone together. It knows the
app's own client and those of the transactions it opens, and throws for any other.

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
- **The types of a service** are made of `Models`, `Shape` and `Only` from `src/prisma/types.ts`.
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
