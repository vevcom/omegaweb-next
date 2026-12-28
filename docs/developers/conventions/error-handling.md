# Error handling

- Service operations use custom error classes from `src/services/error.ts`
- `Smorekopp`: base error class for service errors
- `ParseError`: validation and parsing errors
- Error handling is managed internally by the ServiceOperation system via `makeAction()`

How a failed action is shown to a user is under
[Actions in client components](../frontend/calling-services.md#actions-in-client-components).
