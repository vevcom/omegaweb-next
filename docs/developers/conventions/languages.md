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
from it, and so does everything else that depends on the languages, so nothing else lists them.

## Writing a text

- The texts of a component or a page stand in a `texts.ts` beside what uses them, which exports them as `texts`, as a
  service has its `constants.ts`.
- A text is plain data, so it can be stored, sent to the browser and carried by an error. A sentence with a value in it
  is a function that gives the object.
- The words of our own, such as verv and prikker, are said as [Our words in three languages](language-terms.md) says
  them.
- Leave a language out rather than guess, since bokmål is shown in its place.

## In a component

**A component picks with `pickText(text)`**, which knows the language of the one who reads:

- A server component is given it by `serverPage` or `serverLayout`, whose `render` receives `pickText`.
- A client component takes it from `usePickText()` in `src/contexts/Language.tsx`. A function cannot be handed to it
  from the server.

No component reads the session for the language. `serverPage` and `serverLayout` also place the `LanguageProvider` that
`usePickText` reads, so a page is in one language throughout.

## Whose language it is

The language and the theme are the `uiPreferences` of the session. The language is never part of an address, so a link
shows each reader the page in their own.

- **A user's** is stored with them, in `User.language`, and reaches the session as the rest of the user does. The
  column is a text and not an enum, since an enum would be a second list of the languages and need a migration for each
  new one. Where it is empty, their language is found as anyone else's is.
- **Anyone else's**, a visitor's or a company user's, is the one the cookie `language` holds, or else bokmål. What
  the cookie holds is used only when it is one of the languages.

Nothing sets either yet, so everyone reads the site in bokmål.

**Signing in and out leaves the cookie as it is.** While a user who has a language of their own is signed in, theirs is
used, whatever the cookie holds, and once they sign out the cookie's is again. So a shared computer keeps nothing of
what a user has stored.

A cookie is of one domain, so the language kept on one site is not known on the domain of another, nor on the auth
domain when that is set apart.

**`Accept-Language` is not read.** A search engine and anyone else without the cookie gets the same page at an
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
