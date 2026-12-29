# Error handling

An operation that cannot do what it is asked throws a `ServiceError` from `src/services/error.ts`, with one of the `errorCodes`
there and a message for the user. What the authorizer or a schema refuses is thrown by the ServiceOperation system, so an
operation does not throw for either. `makeAction()` turns what is thrown into the answer of the action, so an action catches
nothing itself.

## The message

**A message is a `LanguageText`**, so it may be written in several languages, and is carried whole to where it is shown:

```ts
throw new ServiceError('NOT FOUND', { nb: 'Fant ikke hytta', nn: 'Fann ikkje hytta', en: 'The cabin was not found' })
```

The `errorMessage` of an authorizer takes one too, and so does what a soft check flags and what a `Step` of a form refuses
with. What shows a message picks the language, as [Languages](languages.md) says.

**In a schema it is wrapped in `issueMessage`** from `src/lib/fields/issueMessage.ts`, since zod takes nothing but a string
there. A plain string needs no wrapping:

```ts
z.string().min(2, issueMessage({ nb: 'Navnet er for kort', nn: 'Namnet er for kort', en: 'The name is too short' }))
```

The issues of a parse become messages with `errorMessagesOf(parsed.error)`, beside it, which reads the languages back. The
`message` of an issue is never shown as it is.

A required, a too short or a too long field and an invalid email need no message of their own:
`src/lib/fields/errorMap.ts` has one for each, in every language, which `parseData` gives where the schema says nothing.

**Where no one has a language**, as in the API and the protocols of others, a message is in bokmål, picked with
`pickDefaultText`. The messages an authorizer joins, as `… eller …`, are joined in the languages all of them are written in.

## Showing it

How a failed action is shown to a user is under
[Actions in client components](../frontend/calling-services.md#actions-in-client-components).
