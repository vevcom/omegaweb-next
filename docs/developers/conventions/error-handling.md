# Error handling

An operation that cannot do what it is asked throws. What the authorizer or a schema refuses is thrown by the
ServiceOperation system, so an operation does not throw for either. `makeAction()` turns what is thrown into the answer of
the action, so an action catches nothing itself.

## An error is a code with data

An error is a plain object, `SmorekoppType` from `src/lib/errors/error.ts`:

```ts
{ code: 'lockers.locations.hasLockers', kind: 'UNPERMITTED CASCADE', data: { lockers: 14 }, text: { nb: '…', en: '…' } }
```

- **The code** says which error it is, and is the name of the service with the name of the error.
- **The kind** says what sort of failure it is, and gives the HTTP status. `kinds` in the same file has them all.
- **The data** is what happened, as strings, numbers, booleans, null, and lists and objects of them. It may reach the
  browser, so it holds only what the text tells.
- **The text** is made from the data, in each language it is written in.

**A service declares its errors in an `errors.ts`**, with a text, or a function from the data to one:

```ts
export const lockerLocationErrors = defineErrors('lockers.locations', {
    hasLockers: {
        kind: 'UNPERMITTED CASCADE',
        text: ({ lockers }: { lockers: number }) => ({
            nb: `Lokasjonen har ${lockers} skap. Slett dem først.`,
            en: `The location has ${lockers} lockers. Delete them first.`,
        }),
    },
})
```

`defineErrors` gives a function that makes each, and the class `Smorekopp` is what is thrown with it:

```ts
throw new Smorekopp(lockerLocationErrors.hasLockers({ lockers: 14 }))
```

- An `errors.ts` may be used in the browser, so it imports `defineErrors`, texts and types, and nothing of the server.
  ESLint refuses every other import. A pure function it needs is added to `importedByErrors` in `eslint.config.ts`.
- The `message` of a `Smorekopp` is its kind and its code, without the data and the text, since those may name a person.
- `commonErrors` has an error of each kind, and `databaseErrors` one of each thing the database may refuse, which the
  ServiceOperation system throws for the operation.

## The old form

Most areas throw a kind with a text written there and then, and are moved one at a time:

```ts
throw new ServiceError('NOT FOUND', { nb: 'Fant ikke hytta', nn: 'Fann ikkje hytta', en: 'The cabin was not found' })
```

It gives the common error of the kind with that text, and its `message` is the kind alone. ESLint refuses it, where
the kind is written out, outside the areas on the list `areasWithErrorsOfTheOldForm` in `eslint.config.ts`, and an area
that is moved is taken off the list.

Of every `Smorekopp`, `errorCode` is the kind and `errors` the messages, each with its `path` where it has one. The answer
of an action, a form and the API still hold these two, and not the object.

A failed parse, `ParseError`, says the text of its kind there, since what zod says may quote the value given, and an error
page is to have none of it. An action and the API answer with its issues, from `parseError`, which a log of the whole error
also holds.

## The message

**A message in the old form is a `LanguageText`**, so it may be written in several languages, and is carried whole to where
it is shown.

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
