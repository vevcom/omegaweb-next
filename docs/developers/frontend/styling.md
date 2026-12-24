# Styling

**Components are styled with [Tailwind](https://tailwindcss.com/docs) classes in `className`.** The theme, the
sizes and the site's own classes are in `src/styles/tailwind.css`. There is no Tailwind config file:
`postcss.config.mjs` only turns Tailwind on.

Before you style something, look for it in `src/app/_components/UI/`, which has the buttons, the inputs, `Card`,
`Tabs` and more. ESLint refuses a raw `<input>` in the `.tsx` files of `src/app` outside that folder, unless it is
hidden.

## Colours

**Never write a colour that a theme has a name for.** The user picks the theme, so a colour written as `#1a1a1e` is
wrong in most of them. The names are

| Name | What it is for |
|---|---|
| `base-100`, `base-200`, `base-300` | Surfaces: the page, what lies on it, and what is hovered |
| `base-content` | Text on a surface. Muted text is `text-base-content/80` |
| `primary`, `secondary`, `accent`, `neutral` | Colours of the theme |
| `info`, `success`, `warning`, `error` | Colours with a meaning |

Each colour from `primary` to `error` has a `-content` beside it, the colour of the text on it:
`bg-primary text-primary-content`.

## Sizes

Some of Tailwind's own sizes are replaced:

- **Text** is `text-s`, `text-m`, `text-l`, `text-xl` and `text-xxl`, which grow with the screen. Tailwind's `text-sm`,
  `text-lg` and the others do not exist.
- **Spacing** counts in halves of `--gap`, which is `0.5rem`, so `p-2` is one gap.
- **`mobile:`** is a screen of 800 pixels or *wider*, and `max-mobile:` a narrower one. Tailwind's `sm:`, `md:` and the
  others are still there.
- **Corners** are `rounded-round`, and `rounded-inner` for what lies inside something with those.
- **Fonts** are `font-primary`, `font-secondary`, a serif, and `font-title`.

## The site's own classes

These are written with `@utility` in `tailwind.css`, so they take variants such as `mobile:` as any class does:

- `btn-primary`, `btn-neutral`, `btn-success`, `btn-error` and the others: filled buttons. Use `Button` or
  `ButtonLink`, or `buttonClassName()` for something else that is to look like one, rather than the class alone.
- `ohma-table`: a table.
- `row-list` around `list-row`, with `list-row-thumb`, `list-row-lead`, `list-row-main` and `list-row-meta` in it: a list
  where each item is a row. `src/app/(omegaweb)/omegaquotes/OmegaquoteRow.tsx` is one.
- `image-card-list`: a grid of cards.
- `header-pill`, `close-btn`, `layer`, `round`, `shadow-soft`: smaller parts.

A class used in one component is not added here. A long list of classes used twice is a constant whose name ends in
`ClassName`, which the linter then checks as it does `className`.

## Classes a component is given

A component that takes a `className` writes the defaults that may be overridden with `[:where(&)]:`, which gives them
no weight, so that the class it is given wins: `[:where(&)]:relative` in
`src/app/_components/Image/StandardImageServer.tsx`. Without it, the order of the classes in the stylesheet decides, and
not their order in `className`.

A long class string is written over several lines in a template literal, with the variants on lines of their own.
`npm run lint:fix` wraps it.

## Themes

The themes are in `src/lib/theme.ts`, each a value for every colour above. `SiteTheme` sets one for the whole document,
and each site renders it in its layout:

- Omega's site has the user's own theme, and `STANDARD` for a visitor.
- The career site has `careersTheme`, always.
- The revue site has `revueTheme`, and a revue's own pages the one `revueThemeOf` makes from the revue's palette.

An element in a theme of its own takes `{...scopedThemeProps(colors)}`, as `src/app/(revue)/_components/RevueCover.tsx`
does.

`tone-light:` styles something for the light themes only. It reads the nearest `data-tone` around the element.

A new theme is a value of the enum `Theme` in the Prisma schema, with its [migration](../database/migrations.md), and an
entry in `themes` and `themeLabels`. The compiler refuses the enum value until both have it.

## Global styles, Ohma and SCSS modules

`src/styles/globals.scss` sets what bare elements look like, such as headings and links. It is in `@layer base`, so a
Tailwind class always wins over it.

**Ohma** is the SCSS module `src/styles/ohma.scss`: the same colours, fonts and sizes as variables, and mixins for some of
the classes above. A `*.module.scss` file takes it with `@use '@/styles/ohma'` and writes `ohma.$colors-primary`. A few
components have such a file, for example `src/app/_components/NavBar/Menu.module.scss`. A mixin and the class of the same
looks are two pieces of code, so a change to one is made in both.

`npm run lint:style` checks the CSS and the SCSS, see [Lint](../conventions/lint.md).
