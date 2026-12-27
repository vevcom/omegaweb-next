# Saving

## `defaultValues`

**`defaultValues`** is what the fields start as, by name: `defaultValues={{ name: foo.name }}`. The compiler holds them to the names and the types the capability's data schema takes. They are taken again only when they change while nothing is unsaved, see `saveBar` below, so a form that is saved and stays on the page keeps what was typed, and a form that saves itself starts over from those given after its save that differ from what it holds, see `autosave` below.

## `autosave`

**`autosave`** makes a form that saves itself, and has no submit button. It renders no `<form>`, since it has nothing to submit, so it may hold other forms, such as an order whose items hold forms of their own, and Enter in a field does not save it: the leave and the timer do. It takes no `saveBar`, and a `Form.SubmitButton` or `Form.UnstyledSubmitButton` in it throws. It saves shortly after the last change, and at once when a field is left, which a tick of a `boolean` field does, or the form is taken away.

One save is under way at a time. A save asked for meanwhile, by the timer, a leave or the form being taken away, reads the values at that moment and sends them once the save before has answered, unless a later change has replaced them, so what was typed is saved also when its field is gone by then. An answer to older values never says that newer ones are saved.

A save that fails leaves the form unsaved until the next change or the next leave, which try again, and nothing tries on a timer.

Defaults given after a save, with no change since, are newer than what it holds, so it starts over from them when they differ, as an order of sections does when a section was removed while its drag was saved. So what its fields write is stored as it is sent: a schema or an operation that trims or otherwise changes a value would start the form over while its user pauses in it, and make an uncontrolled input anew.

The errors that belong to no field are shown where the button would be, and with `errorRoom={false}` at `Form.Form`, which only a form that saves itself takes, they keep no room and are laid over what is below the form, as a field's error is, so a refused save moves nothing, as on the committees' order.

**`<Form.SaveStatus />`**, placed in the body, shows where it is as an icon in the form's top right corner: nothing before the first change, then not saved, saving, saved or failed. It reads the form it is inside through a context that holds the state of the save and nothing of the values.

## `saveBar`

**`saveBar`** puts the button in a bar at the bottom that says whether anything is unsaved and offers to discard it, which puts back what the form started from or last saved, and makes anew only the inputs of the uncontrolled kinds and the rows of the lists. A form with a save bar takes no input while a save and its refresh are under way. After a save what was saved is what the form starts from, and when it is given `defaultValues` that differ from the last ones, such as by a page refreshed after the save, it takes them if nothing is unsaved, and otherwise discard puts them back.

## `revertToDefaultsOnError`

**`revertToDefaultsOnError`**, a boolean given with the capability, as `Submitter.fromCapability({ capability, revertToDefaultsOnError: true }, body)`, and to `Submitter.fromContract` the same way, and not with `inParts`, false when left out, makes a submit or a save refused by the browser's check or by the server, or by a `Step` before the save, put back what the form started from or last saved, or the defaults given since, so nothing is unsaved after and a form that saves itself does not try again, and still shows why, which a form of an order sets, such as `CommitteeOrderSubmitters.tsx`, and a form that holds text leaves off, so what was typed is kept.

A form that starts over, by a revert, a discard or defaults taken anew, makes nothing under it anew but the input of each uncontrolled kind and the rows of each list, so the items of an `order` field and the forms in them keep what they hold, and the field shows the order started over to. The rows are given new keys, as a list written whole is, since a row has no name the form knows it by, so it cannot tell which row of what it started over to was which before.

## `Result`

**`<Result>{result => ...}</Result>`**, the member `Result`, renders what a function of what the action gave for the last submit that succeeded gives, such as a key that is shown once, and is given `undefined` before one has. It is typed by what the capability's action gives. A sub-service's form's is what its entry says its operation returns, and `unknown` where it says nothing. It is for showing what came back: nothing in a form runs an effect on a result, since an effect after a save is a prop of the form, as the API key's form closes its pop-up some time after the key is shown, with `closePopUpDelayMs`, or a `Step` the form runs, as the company user's sign in after a chosen password is an `afterSave` of the reset password form (`SignInWhenChosen` in `AccountFlowComponents.tsx`). See `ApiKeySubmitters.tsx`, `CreateApiKeyForm.tsx` and `ShownApiKey.tsx`.

## `navigateOnSuccess`

**`navigateOnSuccess`**, given beside the capability, says where to go a moment after a save, from the values saved, the prop `navigateWith` of `Form.Form`, plain data such as the config of the pages it goes to, and what the action gave, typed by the capability's action, such as the id of what it made. One that takes a `navigateWith` is given it at every mount, which the compiler holds the tag to, and one that takes none is mounted with none and says the address itself. A form given `refreshOnSuccess` too refreshes as it would without it when it goes to the page it is on, and otherwise refreshes as it goes and not before, since the save may have moved the page it is on, such as by a new name in its address, and the refresh empties the router's cache, so back does not bring that page as it was. See `EventSetupSubmitters.tsx` and `ManualNotificationChannelSubmitters.tsx`.

## `Step`

**No function props, and no hooks in the body.** `Form.Form` takes no `onSubmit`, `onChange` or `successCallback`, so a server component can mount a form, and a form's `props` hold a function only where a client component mounts it. What happens after a save is a prop of the form, such as `refreshOnSuccess`, and what no named prop covers is a **`<Step beforeSave={values => ...} afterSave={(result, values) => ...} />`**, the member `Step`, placed in the body or in a component the body renders. The form runs it, so it is no effect on a result: `beforeSave` once the values have passed the check and before the action is called, and `afterSave` once the action has succeeded, in a form that sends a list in parts once its last call has, given what it gave, typed as `Result` is.

Each is given the values that submit sends, typed as the capability's data schema takes them, so what is typed while the save is under way does not change them. Each is awaited, and the button shows its wait from the press until the last `afterSave` is done, while a second press sends nothing. Each refuses by giving a message, which is the form's error that belongs to no field, and goes on by giving nothing, and a step that throws refuses as an action that throws does. A refusal before sends nothing, and one after leaves the form unsaved with the values as sent, also with `revertToDefaultsOnError`, since the server has saved them, and with no success, result, refresh, close or navigation, which all wait for the last step.

Several steps run in the order they were mounted and a refusal stops the rest. A submit runs the steps mounted when it starts, so one mounted meanwhile runs from the next submit, and one taken away is no longer run, but for one with `runsWhenGone`, whose `afterSave` changes what stands outside the form, such as the images of an album when the pop-up was closed before the answer. The form waits for each step, so a step must settle, by resolving, refusing or throwing, or the button waits for good, and a form with a save bar takes no input. The functions are read when they run, so they need no memoising. A step renders nothing, throws outside its form as a field does, and throws in a form that saves itself.

A payment by card is such a step: `CardPayment` in `Ledger/Modals/`, placed in the form with the form's `Step`, submits Stripe's element before the save and after it confirms the payment of what the action gave and waits until it has settled, as the ledger's deposit does (`DepositModal`).

A form refreshes the moment its save succeeds, except one with `closePopUpOnSuccess`, which shows its check mark first and refreshes as its pop-up closes, since a refresh may take the form away. The pop-up closes a moment after the success, or `closePopUpDelayMs` after it when that is given, and a success before it has closed gives it the whole delay again. An effect a form needs and `Form.Form` lacks is added to it as a prop, for every form.

## `inParts`

**`inParts`**, given beside the capability as `Submitter.fromCapability({ capability, inParts: { name, partsOf } }, body)`, sends a list of the data in parts, one call of the action for each, for a list a user picks that one request cannot carry, such as the images of `CollectionAdmin.tsx`, `inParts: { name: 'imageFiles', partsOf: imageBatches }`. `name` is a key whose value is a list, and `partsOf` a plain function, beside the constants it reads, that splits that list, every item once and in its order, into what one call may carry, as `imageBatches` splits files into batches of as many as one request may carry.

It is still one submit: the form checks every part with the data schema before it sends any, as one call will send it, so a refinement of what one request carries holds for each part and an issue of a part is shown at its field, and the empty list is checked as one part. Then it sends the parts one after another, in order, each with the other values as they are, and takes each part the server answers as saved out of the field, so a refused or cut-off part stops the rest, its issues are shown as any refusal, and the field holds that part and those after it, which is all a retry sends.

A part of which the operation saved some before it refused, or which it saved while its answer was lost, is therefore sent again whole. Of an entry with `retryGuard`, see [Concurrency](../../conventions/concurrency.md#an-act-sent-twice), a part whose answer was lost is sent again under its key and answered with what it saved, and each part saved is an act of its own, also one of the same values as the part before.

The parts are made at the press, so what is added to the list or taken out of it meanwhile changes nothing of what that submit sends. The button waits from the press until the last part and its steps are done, a second press meanwhile sends nothing, `beforeSave` runs once before the first part and `afterSave` once after the last, given what the last call gave, as `Result` and `navigateOnSuccess` are, and nothing follows a refused part: no step after, success, refresh, close or navigation, although the parts before it are saved.

Its body is given the member **`Progress`**, which no other form has, `<Progress>{({ sent, of }) => <ProgressBar progress={sent / of} />}</Progress>`, which renders while the parts are sent, given how many are saved of how many. The compiler refuses a name whose value is no list, a `partsOf` of another list's items, `revertToDefaultsOnError` beside it, since what the parts before a refused one saved cannot be put back, and the form mounted with `autosave`. `Submitter.fromContract` does not take it.
