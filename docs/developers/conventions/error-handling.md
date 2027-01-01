# Error handling

An operation that cannot do what it is asked throws a `ServiceError` from `src/services/error.ts`, with one of the `errorCodes`
there and a message for the user. What the authorizer or a schema refuses is thrown by the ServiceOperation system, so an
operation does not throw for either. `makeAction()` turns what is thrown into the answer of the action, so an action catches
nothing itself.

An error of the database is turned into a `ServiceError` by the ServiceOperation system, which also logs it. Only a row that an operation
of `read: true` does not find is not logged, since a visit to what is not there is no fault of the server. So a row that the visitor names,
such as by an id in the address, is read with `findUniqueOrThrow` and needs no check of its own. A row the site must have is asked for with
`findFirst` or `findUnique`, and its absence is logged.

How a failed action is shown to a user is under
[Actions in client components](../frontend/calling-services.md#actions-in-client-components).
