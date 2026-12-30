# Pop-ups

A pop-up is a `PopUp` from `src/app/_components/PopUp/PopUp.tsx`: a button, and content shown over the page when it
is pressed.

```tsx
<PopUp popUpKey="new_omega_quote" showButtonContent="Ny" showButtonClass={buttonClassName()}>
    <p>Innholdet</p>
</PopUp>
```

In the header of a page, use the ready made ones of `src/app/_components/HeaderItems/HeaderItemPopUp.tsx`, such as
`AddHeaderItemPopUp` and `SettingsHeaderItemPopUp`, which give the button its icon and its looks.

A page says what its header holds, and `PageWrapper` places it, the same on every page: `back`, the link to the page this one
is under, `createItem`, what makes something new, then `search`, `headerItem`, the page's own items such as filters and
settings, and the link to `archiveHref` at the right edge. A page with no `PageWrapper` gives the same to `HeaderRow.tsx` beside the pop-ups.

Where a value is picked from a list in a pop-up, use `PickInPopUp.tsx` beside `PopUp.tsx`, as
`src/app/_components/Company/CompanyPicker.tsx` does.

**Every pop-up has a `popUpKey` no other pop-up on the page has.** The key is how the open one is known, and nothing
checks that it is unique. A pop-up in a list carries the id of its row, as
``popUpKey={`LicenseSettings ${license.id}`}`` in `src/app/(omegaweb)/admin/licenses/page.tsx`.

## The props

They are `PropTypes` in `PopUp.tsx`, and most say themselves what they are. Three do not:

- **`customShowButton`** draws something else than the button. It is a function given `open`, as in
  `src/app/_components/Ledger/Modals/DepositModal.tsx`.
- **`storeInUrl`** keeps the open pop-up in the address of the page, so a link can open it. Its `popUpKey` must then be text.
- **`modal={false}`** leaves the page behind within reach. Every pop-up that a card is paid with in has it, since the
  bank's own check may be put in `<body>`, where a modal dialog covers it and lets no one press it.

## How it behaves

- **One pop-up is open at a time.** Opening another closes the first.
- It closes on Escape, on a click outside it, on its close button and when the user goes to another page.
- Its content is mounted when it opens and unmounted when it closes, so what was typed in it is gone.
- Focus moves into it when it opens, and back to the button when it closes.
- It is as wide as its content asks for, and has a least width of its own, so a form in it sets a width only to be wider.

## A form in a pop-up

Place the form inside the pop-up, and the gate around it, so that one who may not submit sees no button. The form
closes the pop-up with `closePopUpOnSuccess`, given the same key:

```tsx
<Form.Allowed submitter={create}>
    <AddHeaderItemPopUp popUpKey="new_omega_quote">
        <Form.Form
            submitter={Submitter.bind(create, { params: { userPosterId: userId } })}
            title="Ny Omegaquote"
            submitText="Legg til"
            refreshOnSuccess
            closePopUpOnSuccess="new_omega_quote"
        />
    </AddHeaderItemPopUp>
</Form.Allowed>
```

This is `src/app/(omegaweb)/omegaquotes/CreateOmegaquoteForm.tsx`. When the pop-up closes, and what the form does
first, is under [Saving](forms/saving.md#step).

## Where it is shown

The content is drawn by a React portal in the `PopUpProvider` of `src/contexts/PopUp.tsx`, which
`src/app/layout.tsx` mounts once around every page. Two things follow:

- **React contexts reach it.** The content has every context of the place the `PopUp` stands in, so it needs no
  provider of its own.
- **CSS does not.** The content is not inside the page's elements, so it inherits nothing from them: not the fonts and
  variables a site sets on its wrapper, nor a [theme of one element](styling.md#themes). Its `data-tone` is that of
  `<html>`, the user's own theme.

A pop-up opened from inside a pop-up would close the one it stands in. Where both must be open, the content of the
outer one is wrapped in a `PopUpProvider` of its own, as `src/app/_components/Event/TagHeaderItem.tsx` does. The
question a form asks before it submits needs none: it is a dialog of its own, in front of the pop-up.
