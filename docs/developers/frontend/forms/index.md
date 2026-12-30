# Forms

A form is declared, with `Submitter` from `@/components/Submitter/Submitter`, once with its body, in a `'use client'` file, which gives its submitter, and any component mounts the submitter with `Form.Form`, of `Form` from `@/components/Form/Form`, also one the server renders. `Form` is the UI alone: `Form.Form`, its gates and the parts a body places. See `src/app/(omegaweb)/omegaquotes/` and `src/app/(omegaweb)/admin/lockers/`.

```tsx
// FooSubmitters.tsx, beside the components that mount it
'use client'
export const UpdateFooSubmitter = Submitter.fromCapability({ capability: fooCapabilities.update }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

// any component
<Form.Form
    submitter={Submitter.bind(UpdateFooSubmitter, { params: { id: foo.id }, authorizerData: { userId: foo.ownerId } })}
    submitText="Lagre"
    refreshOnSuccess
/>
```

This page is about declaring a form and mounting it. The others:

- [Fields](fields.md): the fields, parts shown by a value, lists of rows, tabs and soft checks.
- [Kinds](kinds.md): what a kind of field is, and a form's own kinds.
- [Edit mode and gates](edit-mode-and-gates.md): forms shown only in edit mode, and what stands with a form.
- [Buttons](buttons.md): the form's button, several buttons, and buttons that look like something else.
- [Saving](saving.md): what a form starts from, forms that save themselves, and what happens after a save.
- [The forms of a sub-service](sub-services.md): forms that know no owner, and the owner's client capabilities.

## Declaring a form

**`Submitter.fromCapability(config, body)`** is called at the top of a `'use client'` file, since a schema cannot be passed from a server component to a client component, and the form's body is written there with it. The config is the capability and what is given beside it, `SubmitterConfig` in `src/app/_components/Submitter/makeSubmitter.ts`: a form's own kinds, see [Kinds](kinds.md#a-forms-own-kinds), a soft check or the member of a union the form is of, see [Fields](fields.md#soft-checks), and what happens at a save, see [Saving](saving.md).

The body is given the form's members, which exist nowhere else, such as `Field`, the field of that form. They are typed by the form's own data, `FormMembers` in `src/app/_components/Form/MakeForm.tsx`. [Fields](fields.md), [Buttons](buttons.md) and [Saving](saving.md) say what each is for. The body gives what the form holds: its fields, and whatever else stands among them, such as text, a `Form.SubmitButton` or a `Step`.

It is called once, where the form is declared, so it runs no hook, and what of it needs one is a component the body renders, given the members. A form that holds values of its own, such as options its page reads or a callback of the client component that mounts it, takes them as its `props`, and its body is then a function of them, rendered as a component inside the form: `({ Field }) => ({ committees }: CreateEventProps) => <>...</>`. **A body that is a function takes the form's own values**, so one of none, `members => () => ...`, is a type error. A form with no fields has no body.

What `Submitter.fromCapability` gives is the form's submitter, which is no component: `Form.Form` mounts it, and `Form.Editable` and `Form.Allowed` are its gates, so a server component imports the submitter and hands it to them as any other component does.

**A form is declared once, as a named constant at the top of a module.** `Submitter.fromCapability(...)`, and `Submitter.fromContract(...)` of a sub-service, is the whole right side of a top-level `const` whose name ends in `Submitter`, exported where another file mounts it: in the mounting file when that is a client file and nothing else mounts it, and otherwise in a `'use client'` file of its own beside the components that mount it, such as `OmegaquoteSubmitters.tsx`. ESLint refuses one written inline, in a function, or under a name of something else, and in `src` a file that calls `Submitter.fromCapability(...)` or `Submitter.fromContract(...)` without `'use client'` as its first statement. It reads the call as it is written, so it does not see `Submitter` under another name. A file that holds a body is `.tsx`, named as its folder's file-name rule says.

**A form split over several files** declares its config as a constant first, and each helper takes `Submitter.BodyOf<typeof fooConfig, FooProps>`, `{ members, props }`, the members and the form's own values, passed on whole, `<Rows members={members} props={props} />`, which holds the helper's fields to the form's schema as the body's are. A helper of two forms is typed by the one whose members the other's fit, as `HighlightFields` is by the create form's. Every form's `Field` fits one typed so, also that of a form without the names, so a helper that forms of other data mount writes out its members by the uses it has for them, and a form that lacks a name or a kind is refused where it mounts it, as in `PaymentFields`, which the three forms that pay share. `Submitter.BodyOf` takes a sub-service's config too.

## A form with no fields

**A form with no fields** has no body: a button that calls the action, with the same wait, check mark, error and confirmation as any form, and nothing for a user who may not. It is how an action that takes no data is called, such as a destroy: `export const DestroyFooSubmitter = Submitter.fromCapability({ capability: fooCapabilities.destroy })`, mounted as `<Form.Form submitter={Submitter.bind(DestroyFooSubmitter, { params: { id: foo.id } })} />`.

## Mounting a form

**`Form.Form`** mounts a submitter with nothing left to bind. What the capability takes is bound to its submitter before the tag, with **`Submitter.bind(submitter, values)`**, of any submitter, whichever constructor made it: `params`, what the capability's params schema takes, `implementationParams`, for an owner's implementation of a sub-operation, and `authorizerData`, the data its authorizer still needs. It is a plain function that gives plain data and makes no component, so it is called as a component renders, a server component too, and in as many stages as there are places that know the values, each value once: `const bound = Submitter.bind(UpdateFooSubmitter, { authorizerData })` where the authorizer data is known, and `Submitter.bind(bound, { params: { id } })` at the tag.

Mounting a submitter with something still to bind is a type error that names what, and so is binding what the capability does not take or what is bound already. A submitter whose capability takes nothing is mounted as it is, `submitter={CreateFooSubmitter}`, and ESLint refuses a bind that binds nothing, `Submitter.bind(x, {})` or `ClientCapabilities.bind(x, {})`.

Beside its submitter the tag takes what is no binding: `props`, the form's own values, required when the body takes them and refused when it takes none, everything below, and `editMode` and `fallback`, see [Edit mode and gates](edit-mode-and-gates.md). `props` is plain data when a server component mounts the form. It decides the capability itself and renders its `fallback` for a user who may not submit, and nothing without one.

When the params or implementation params bound to its submitter change, compared by value, whatever the order of their keys, so that a submitter bound anew at each render keeps it, the form is made anew and what was unsaved is dropped, so what was typed for one target is never sent to another; a form that saves itself saves it to the old target as it goes. When the authorizer's data or `props` change, the form keeps what it holds. It takes no children, since the body is declared with the form.

Everything else about a form is a prop of `Form.Form` too, given where the form is mounted: its title, what its button says and looks like, whether it asks before it submits, what it starts from and what happens after a save. They are `FormProps` in `src/app/_components/Form/formProps.ts`. Those of the button, such as `disabled`, `submitButton` and `confirmation`, are explained under [Buttons](buttons.md), those on what a form starts from and what a save does under [Saving](saving.md), and `editMode` and `fallback` under [Edit mode and gates](edit-mode-and-gates.md).

The button says "Opprett" when `submitText` is left out, so give a form that changes something its own, such as "Lagre".

## What a submit does

A form holds the values of its fields by their `name`. On submit it parses them in the browser with the capability's data schema, through `parseData` in `src/services/parseData.ts`, which the operation parses with too. A refused form sends no request. Otherwise the action is called with the values as they are, once, or once for each part of a list sent in parts (`inParts`), each part parsed as it is sent, and the server parses them again.

A form of a capability whose entry asks for the retry guard sends a key beside the values, `{ data, retryKey }`, one for each act: the same while the values sent are the same and the act has not succeeded, so a press again after a request cut off, or after a step after the save that refused, is the same act. A form of any other capability calls its action with `{ data }` alone.

An issue is shown at the field it names, and by the submit button when it names none, whether the browser or the server raised it. A field is checked when it is left, once it has been changed, and after a refused submit the form is checked as its values change.

A field left by pressing a button that submits the form, its own, a `Form.SubmitButton`, a `Submit` or the save bar's, or the button that opens its confirmation, is not checked on that leave, so its error does not come or go and move the button from under the pointer before the click lands. The press lasts from the mouse down on the button to the next mouse up, which a tap sends too. A moment after the mouse up, once the click has submitted or opened the confirmation, the fields left meanwhile are checked, unless a refused submit has already shown every issue, so a press dragged off the button and released checks them too. A field left by Tab onto the button is checked as any other.

A submit while one is under way does nothing, and neither does one while the check mark of the last one shows, unless the user has changed something since that one was sent. Defaults given again and a value a field shows by itself are no change of the user's. A change takes the check mark away, so the button says what it does again, and what was typed while the save was under way is sent by the next press. In a form that makes something and stays open, such as the one that registers a guest to an event, that press makes another.

## Where the state is

**The form's state stays in `Form/`, and what a submitter is in `Submitter/`.** Outside those folders only `Form` and `Submitter` are imported from them, besides `FormContext` and `constants` of `Form/`, which ESLint enforces, so no component reads or drives a form's values through its store. ESLint also refuses outside `Form/` reading `Mount`, `Editable` or `Allowed` off what is named as a submitter or stands in an object named as submitters, which `Form.Form` and the gates render, and a bind that binds nothing, and in `src` writing a bound value by hand, and outside `Form/`, `hooks/capabilities/`, `ClientCapabilities`, `Submitter/` and, for its types, the file that makes and mounts a paging, importing `@/lib/capabilities/bound`, which opens one, or `@/lib/capabilities/boundTypes`, its types. `Submitter/` is made of the form's own parts and may import them, and `Form/` reads what a submitter is in `Submitter/`. The form's tests may import from both, read the parts of a form and bind nothing.
