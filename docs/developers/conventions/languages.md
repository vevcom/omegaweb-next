# Languages

The site is to be read in bokmål, nynorsk and English. A text is written once, in one object with a key for each
language:

```ts
const save: LanguageText = { nb: 'Lagre', en: 'Save' }
```

**Bokmål is required and the others are optional.** `textPicker(language)` makes the `pickText` of a language, and
`pickText(text)` gives the text in it, or in bokmål where it is not written in that one. Nothing else picks, so no
caller writes a fallback of its own.

`src/lib/languages.ts` says which languages there are, in one list with the default first. The type of a text follows
from it, and so does everything else that depends on the languages, so nothing else lists them.

## Writing a text

- A text is plain data, so it can be stored, sent to the browser and carried by an error. A sentence with a value in it
  is a function that gives the object.
- The words of our own, such as verv and prikker, are said as [Our words in three languages](language-terms.md) says
  them.
- Leave a language out rather than guess, since bokmål is shown in its place.

## Passing a text on

**A service returns the whole object, and the page picks the language**, so no answer is kept once per language, neither
in a cache nor in the database.

## A plain string

A plain string is a text in bokmål alone, so what takes a `LanguageText` also takes the strings that are not moved yet.
It is for the time the site is moved, one area at a time. When all of it is, a lint rule is to refuse the plain string.
