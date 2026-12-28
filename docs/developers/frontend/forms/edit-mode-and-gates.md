# Edit mode and gates

## `editMode`

**`editMode`** shows a form only in edit mode, to those its authorizer lets in: a form mounted with it tells the edit mode context that one more thing is editable while its authorizer passes, which shows the pencil, takes that back when the authorizer stops passing or it is taken away, and shows its form while its authorizer passes and edit mode is on. Only the form reads the edit mode context. With `editMode="overlay"` the form stands beside the content it edits, in a positioned box, draws the pencil overlay (`EditOverlay`) over that box, opens its form in a pop-up on a click and closes the pop-up on success, as `CmsLinkEditor` does.

## `fallback`

**`fallback`** is what renders in place of the form: when its authorizer refuses, and with `editMode` also while edit mode is off, such as the heading an article's name is edited in place of (`ArticleName.tsx`), or a sentence for one the authorizer refuses (`EditProductForShopForm.tsx`).

## `Form.Editable`

Where more than one form, or a form and what is laid out around it, is shown in edit mode, **`Form.Editable`**, given the submitter, is that content shown as the form would be with `editMode`, with the same registration and `fallback`, and with `overlay` in the pop-up of the pencil overlay. It decides the capability's authorizer with the authorizer's data alone, so it takes a submitter whose authorizer's data is bound, with or without its params, `<Form.Editable submitter={Submitter.bind(UpdateFooSubmitter, { authorizerData: { ... } })} fallback={...}>`, and one whose authorizer needs no data as it is.

A panel of forms of one authorizer is that authorizer's `Form.Editable` around them, each form deciding its own, as `EditNews.tsx` and `OmbulAdmin.tsx`, and the image picker is the image's `Form.Editable` with `overlay` (`CmsImageEditor.tsx`).

## `Form.Allowed`

**`Form.Allowed`** is `Form.Editable` with no edit mode: content the caller lays out, shown to those the authorizer lets in, and `fallback` to the others, with nothing registered, so it takes no `overlay`. It is how the button of a pop-up around a form is shown, `<Form.Allowed submitter={Submitter.bind(CreateFooSubmitter, { authorizerData: { userId } })}><AddHeaderItemPopUp ...><Form.Form submitter={...} ... /></AddHeaderItemPopUp></Form.Allowed>`, as `CreateOmegaquoteForm.tsx`, and a list item, a heading or a section that stands with a form, as `admin/lockers/LockerLocationSettings.tsx` and `committees/[shortName]/admin/page.tsx`. It takes its submitter as `Form.Editable` does.

Given **`anyOf`**, a list of such submitters in place of one, `Form.Allowed` is shown to those any of them lets in: each is the next one's `fallback`, so it decides no authorizer itself, and its content stands in the gate of the first that lets the viewer in, so it is mounted anew if another gate comes to be the one that does. What is shown to those every one of them lets in is the gates nested. See `Allowed` of `implementDoubleLevelVisibilityUI`.
