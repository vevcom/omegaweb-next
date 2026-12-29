# Social icons

Social icons are links to where someone is on other platforms, such as Instagram or LinkedIn, one for each platform and all of
them optional. They are a sub-service in `src/services/socialIcons/`, so an owner implements `socialIconsContract` with its own
authorizers, see [Sub-operations](services/sub-operations.md).

The icons of the frontpage's footer are a [special row](services/special-things.md), whose links the site edits. The first
section of the frontpage for those who are not logged in shows the same row, so an edit in one place changes both. The footer of
the career site has a special row of its own, of `careersFrontpage`.

## The platforms

Each platform is one entry of `socialPlatforms` in `constants.ts`, keyed by its column:

```ts
strava: {
    field: 'strava',
    name: 'Strava',
    icon: faStrava,
    input: /^(athletes|clubs)\/\w[\w-]{0,99}$/,
    example: 'athletes/123456',
    link: input => `https://www.strava.com/${input}`,
},
```

The schema, the form, the icons, the selection and the links are all made from the entries. None of them names a platform.

**What is stored is the input**, such as a username, and never an address. Where a platform has several kinds of page, the input
says which, as `in/` and `company/` on LinkedIn, so the link follows from the input alone.

**The link is made when the icons are read**, by `ownedSocialIcons`. A read of an owner gives `links`, which a page shows, and
`inputs`, which a form edits. A component makes no link, and the shared cache holds the row and not the links.

**A user may paste the address of the page.** `socialIconsLib.readInput` takes the input out of it: the path, or the part of
the address whose own link is that address. So an entry says only how a link is made and not how it is read, and `otherHosts`
where the platform has addresses on more hosts than that of the link. An address that holds no input is refused, such as that
of a post. A page of the platform's own that has one word for its path, such as `x.com/search`, is taken for a name.

**A link leads to its own platform**, since the icon tells the reader where it goes. The entry writes the host, and `input` must
admit no character that ends or leaves a path: no `:`, `?`, `#`, `%`, `\`, `@` or blank, a `/` only after a word the entry names, and
no dot at the start. So nothing a user writes can name another host, or hand an address to a page of the platform that sends the
reader on.

## Whose they are

The row points at its owner, a special one or the row of another service, and is deleted with it. The owner's service implements
`socialIconsContract.update` with implementation params that name the owner by its column, such as `{ userId }` or
`{ committeeId }`, and makes the operation with `implementSocialIconsUpdate`, so no save reaches another's row. It reads the icons
with its own row, by `socialInputsSelection` and `ownedSocialIcons`, as `readProfile` of the users does.

A new owner is a column in `src/prisma/schema/socialIcons.prisma`, unique and deleted with the owner, and its name in
`OwnerColumn` in `types.ts`.

## No row and a failed read

Icons with no row have no links, and the first save makes the row. A read never makes it.

A page that stands without its icons when their read fails leaves the editor out too, as the frontpage and the career
site do by giving their footer `null` and not empty links. An editor filled with empty fields would save them over links that
are still there.

## On a page

`SocialIcons` in `src/app/_components/SocialIcons/` shows the links and holds their editor, which opens from the pencil over them
in edit mode. `SocialIconsEditor` with `standing` is the same form on a page whose purpose is editing, as the settings of a user
and of a company. Both take the owner's client capability of `update`, see
[The forms of a sub-service](../frontend/forms/sub-services.md).

On the page of whoever the links are to, such as a profile, the icons have the look of `socialIconsOnPageClassName`.

## A new platform

It is a column in `src/prisma/schema/socialIcons.prisma`, with its [migration](../database/migrations.md), and an entry in
`socialPlatforms`, which the compiler asks for. The icons are shown in the order of the entries.
