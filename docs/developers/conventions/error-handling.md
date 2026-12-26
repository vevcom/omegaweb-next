# Error handling

An operation that cannot do what it is asked throws a `ServiceError` from `src/services/error.ts`, with one of the `errorCodes`
there and a message for the user. What the authorizer or a schema refuses is thrown by the ServiceOperation system, so an
operation does not throw for either. `makeAction()` turns what is thrown into the answer of the action, so an action catches
nothing itself.

How a failed action is shown to a user is under
[Actions in client components](../frontend/calling-services.md#actions-in-client-components).
