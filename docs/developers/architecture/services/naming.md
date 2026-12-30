# Naming operations, params and data

An operation is made from the entry of its own key, as in `update: defineOperation(fooContract.update, { ... })` and `create: defineSubOperation(fooInternalContract.create, { ... })`, and its schemas, and its authorizer where it has one, are that entry's. A service with no data schemas has no `data` field object, and vice versa.

Data and params are different kinds of input and have separate field objects in `schemas.ts`, exported as `fooDataFieldSchemas` and `fooParamsFieldSchemas`: an entry's `data` picks from the first, what a user writes, trimmed and length-checked, and `params` from the second, what identifies the thing acted on, such as ids, names used as keys, or cursors. Params have looser rules, since a lookup that finds nothing is a NOT FOUND, not a validation error. A new id is still `Zpn.id()` from `@/lib/fields/zpn`, since the database refuses a number too large for one with an error, which is logged. A field such as `name` may appear in both with different rules; never pick a params schema from `dataFieldSchemas` or the other way round. A data schema gives an issue a text of its own only where it says more than the Norwegian text `parseData` gives the common ones, such as «Kan være høyst 50 tegn» (`src/lib/fields/norwegianErrorMap.ts`). Params are not parsed with it, so the longest length of what a visitor searches for has its text in the schema. When entries share the same shape, define a shared const in `contract.ts` and reference it from each entry:

```typescript
// contract.ts
const fooRelation = fooParamsFieldSchemas.pick({ userId: true, groupId: true })

export const fooInternalContract = defineSubContract('fooInternal', {
    createFoo: { params: fooRelation },
    destroyFoo: { params: fooRelation },
})
```

Another service that validates the same kind of input (the auth service taking an email the way the users service does) imports the field object, exported under its service's name (`userDataFieldSchemas`), rather than re-declaring the rule.
