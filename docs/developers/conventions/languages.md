# Languages

The site is to be read in bokmål, nynorsk and English. A text is written once, in one object with a key for each
language:

```ts
const save: LanguageText = { nb: 'Lagre', en: 'Save' }
```

**Bokmål is required and the others are optional.** `textPicker(language)` makes the `pickText` of a language, and
`pickText(text)` gives the text in it, or in bokmål where it is not written in that one. Nothing else picks, so no
caller writes a fallback of its own. [A component](#in-a-component) is given its `pickText`.

`src/lib/languages.ts` says which languages there are, in one list with the default first. The type of a text follows
from it, and so does everything else that depends on the languages, so nothing else lists them. A new language also
needs its own name in `languageNames` in the same file, which the compiler asks for.

## Writing a text

- The texts of a component or a page stand in a `texts.ts` beside what uses them, which exports them as `texts`, as a
  service has its `constants.ts`. `src/app/_components/Form/texts.ts` is one. A config with an entry for each of
  something, such as `permissionConfig`, holds its texts inline.
- A text is plain data, so it can be stored, sent to the browser and carried by an error. A sentence with a value in it
  is a function that gives the object, and stands among the others: `filesPicked: (count: number) => ({ nb: … })`.
- `texts` ends with `satisfies Texts`, which holds each to be a text or such a function.
- The words of our own, such as verv and prikker, are said as [Our words in three languages](language-terms.md) says
  them.
- Leave a language out rather than guess, since bokmål is shown in its place.

## In a component

**Hand a shared component the whole text.** Fields and their options, a form's `title` and `submitText`, the `legend` of
a `Form.Section`, the buttons of pop-ups, the headers of a table and the `title` in a page's `metadata` take a
`LanguageText` and pick themselves, so most texts need no function called. `Button`, `ButtonLink` and `SiteLink` take
one as their children, their `title` and their `aria-label`:

```tsx
<Field kind="string" name="name" label={texts.name} />
<Button>{texts.save}</Button>
<SiteLink href={href} aria-label={texts.close}><FontAwesomeIcon icon={faXmark} /></SiteLink>
```

**Where a component shows a text itself, it picks with `pickText(text)`**, which knows the language of the one who reads:

```tsx
import { usePickText } from '#pickText'

const pickText = usePickText()
```

- It is the same line in a server component and a client component, so a component used from both sides needs nothing
  more. `#pickText` is one of the `imports` in `package.json`, which leads to `src/contexts/pickTextOfRender.ts` where
  server components are built, by the condition `react-server`, and to `src/contexts/Language.tsx` everywhere else, the
  tests too. The first asks the session of the render, and the second the `LanguageProvider`. ESLint refuses an import
  of `usePickText` from either file.
- The `render` of `serverPage` and `serverLayout` is no component, so it is given `pickText`.
- `pickText` is a new function at each render, so an effect does not depend on it.
- **An async component cannot call it**, since React gives an async component no hooks. ESLint refuses it there
  (`react-hooks/rules-of-hooks`), and React would fail the whole render. It is handed `pickText`, or the picked text, by
  the `render` that places it.
- `PickedText` from `@/components/UI/PickedText` shows a text where the markup itself can call no hook: in an async
  component, in the body of a submitter and in that of `componentWithSkeleton`.
- What takes a text or anything else React shows, as a button's children, is typed `LanguageNode`. `pickText` gives what
  is no text back as it is.
- Pick before a text goes into a string, as in `` `${pickText(texts.remove)} ${name}` ``. ESLint refuses the object there
  (`@typescript-eslint/no-base-to-string`).

No component reads the session for the language. `serverPage` and `serverLayout` also place the `LanguageProvider` that
client components read, so a page is in one language throughout.

## Whose language it is

The language and the theme are the `uiPreferences` of the session. The language is never part of an address, so a link
shows each reader the page in their own.

- **A user's** is stored with them, in `User.language`, and reaches the session as the rest of the user does. It is
  chosen in their settings, and a change marks their login sessions stale, so every device has it at the next page it
  opens. A tab that was open keeps the language of its menus and of `<html lang>` until it is loaded again. The column
  is a text and not an enum, since an enum would be a second list of the languages and need a migration for each new
  one. It is empty until the user chooses, and until then their language is found as anyone else's is.
- **Anyone else's**, a visitor's or a company user's, is the one chosen with `LanguageSwitcher`, which a cookie keeps,
  or else bokmål. What the cookie holds is used only when it is one of the languages. The switcher is in the
  navigation of Omega's site, and on the pages of the other sites where one signs in or registers.

**Signing in and out leaves the cookie as it is.** While a user who has chosen a language is signed in, theirs is used,
whatever the cookie holds, and once they sign out the cookie's is again. So a shared computer keeps nothing of what a
user has stored. A visitor who chooses English and signs in keeps English until they choose in their settings.

A cookie is of one domain, so a language chosen on one site is not known on the domain of another, nor on the auth
domain when that is set apart.

**`Accept-Language` is not read.** A search engine and anyone else who has chosen nothing gets the same page at an
address, in bokmål, whatever their browser asks for. Since the language is not in the address, search engines index the
pages in bokmål alone.

**The server renders every text in the reader's language**, also those of client components, since `usePickText` picks
by the language the page was rendered in. So the texts are in the HTML, and none changes when the page wakes up in the
browser.

`<html lang>` is the language of the one who reads, also on a page whose texts are not moved yet and are shown in
bokmål.

**What the shared cache keeps holds nothing of the language.** The cookie's language enters the session in
`RenderCacheServerSession.fromNextAuth`, which reads the session a render has, and nowhere else. So the `uiPreferences`
of an action's session do not know the cookie.

## Passing a text on

**A service returns the whole object, and the page picks the language**, so no answer is kept once per language, neither
in a cache nor in the database.

## A plain string

A plain string is a text in bokmål alone, so what takes a `LanguageText` also takes the strings that are not moved yet.
It is for the time the site is moved, one area at a time. When all of it is, a lint rule is to refuse the plain string.
