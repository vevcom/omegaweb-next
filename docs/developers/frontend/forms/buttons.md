# Buttons

The props of the form's own button are among those of the tag, see [Mounting a form](index.md#mounting-a-form).

## A form that cannot be pressed

**`disabled`** makes the form's own button, a `Form.SubmitButton.Styled`, a `Submit`, the save bar's button and the button that opens a confirmation unable to be pressed, and Enter in a field does not submit. It says nothing of why, which is the page's to say, and the compiler refuses it with `autosave`. See `EventPublishing.tsx`.

## A form that asks first

**`confirmation`** is the question asked before the form submits, also when Enter in a field submits it. It is left out, or `undefined`, where none is asked. Its dialog stands in front of the form and of the pop-up the form may be in, so it closes when the submit is refused, and the refusal is seen in the form. A field the browser itself refuses, such as a required one left empty, is shown before anything is asked.

## A button in the body

`submitButton={false}` leaves the form's own button out, for one of **`Form.SubmitButton`** placed in its body, where the form wants it:

- **`Styled`** is the shared button, for all but the two below.
- **`Unstyled`** has no look of its own, for [a button that looks like something else](#a-button-that-looks-like-something-else).
- **`Icon`** has the buttons that are one icon, `Delete`, `Unlink` and `Deactivate`, for [what is done to a row or an item](#a-button-that-is-one-icon).

`<Form.SubmitButton.Styled>` submits that form and shows its wait, check mark and the errors that belong to no field, also in a form with a save bar, whose bar then holds no button. It is the shared button and takes its look, `color`, `className` and `confirmation`, as the form's own button does, and the form's `submitColor` when given no colour. A form that is its button alone, such as a move or a toggle, places none: it is given its look where it is mounted, with `submitText`, `submitColor`, `confirmation` and `buttonClassName`, and has no body, or one of its hidden fields.

## Several buttons

A form with several buttons, mounted with `submitButton={false}` too, has a **`Submit`** for each in its body, a member as `Field` is, `<Submit sends={{ includeChildren: true }} color="neutral">Med underkanaler</Submit>`, as the notification subscription's row (`UpdateNotificationSubscription.tsx`). It takes the look a `Form.SubmitButton.Styled` does, and `sends`, the values it sends beside the fields, which have no field of their own and which the compiler holds to the names and types of the form's schema. The form remembers which was pressed last: that one shows the wait, the check mark and the errors that belong to no field, among them one the schema has for what it sends, and the others show nothing of the submit and cannot be pressed until it is over. Enter in a field presses the first of them. A submit that comes from no `Submit`, as one from a `Form.SubmitButton.Styled` placed beside them, sends none of their values.

## A button that looks like something else

A button that must look like something else, such as an arrow or an icon, is **`<Form.SubmitButton.Unstyled>`**, a plain button that submits the form around it with no look of its own, taking `className`, `title`, `aria-label`, `aria-pressed`, `autoFocus` and `confirmation`, which asks as the shared button does. It cannot be pressed while the form is `disabled`, is marked unavailable while a submit is under way, and counts as the form's button for a field left by pressing it. The error the shared button shows, the one that belongs to no field, is then placed beside it with **`Form.SubmitError`**, which reads the same submitter and is nothing when there is none. It keeps no room for an error, and with `errorRoom={false}` lays it over what is below the form, or above or beside it where there is no room below, and never over the button. A button at the right edge of a row gives it `alignRight` too, so it goes out to the left, where there is room.

## A button that is one icon

**`Form.SubmitButton.Icon`** has the buttons that are one icon, each named for what it does: **`<Form.SubmitButton.Icon.Delete>`**, the bin, **`<Form.SubmitButton.Icon.Unlink>`**, the broken link, where the press only takes a link away and both things live on, as a group off an account, and **`<Form.SubmitButton.Icon.Deactivate>`**, the crossed-out eye, for what is set inactive and stays on record. Each must be given a `label`, its name for a screen reader and its tooltip, and a `confirmation`, and looks the same everywhere: the shared icon button, with `size="s"` in a row one line of text high. A new one is made from its icon in `SubmitParts.tsx`, not given the icon where it is used. Its `Form.SubmitError` is placed beside it too.
