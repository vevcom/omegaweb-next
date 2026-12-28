# Social icons

Social icons are links to where someone is on other platforms, such as Instagram or LinkedIn, one for each platform and all of
them optional. They are a sub-service in `src/services/socialIcons/`, so an owner implements `socialIconsContract` with its own
authorizers, see [Sub-operations](services/sub-operations.md).

The icons of the frontpage's footer are a [special row](services/special-things.md), whose links the site edits. The first
section of the frontpage for those who are not logged in shows the same row, so an edit in one place changes both.

## The address of a link

**A link leads to its own platform and nowhere else**, since the icon tells the reader where it goes. The schema parses the
address and compares its whole host with the platform's, and what is stored is the address as parsed, which is what a browser
reads. Never check an address by searching its text: `https://github.com.example.com` and `https://github.com@example.com` both
hold the platform's name and lead elsewhere.

The check does not follow the link, so a page of the platform that sends the reader on to another site is taken.

## No row and a failed read

Icons with no row have no links, and the first save makes the row. A read never makes it.

A page that stands without its icons when their read fails leaves the editor out too, as the frontpage does by giving its footer
`null` and not empty links. An editor filled with empty fields would save them over links that are still there.

## On a page

`SocialIcons` in `src/app/_components/SocialIcons/` shows the links and holds their editor, which opens from the pencil over them
in edit mode. It takes the owner's client capability of `update`, see
[The forms of a sub-service](../frontend/forms/sub-services.md).

## A new platform

It is a column in `src/prisma/schema/socialIcons.prisma`, with its [migration](../database/migrations.md), and an entry in
`socialPlatforms` in `constants.ts` with its icon and the hosts its links may go to. The compiler then names the other places that
list every platform. A host belongs there only when the platform alone decides what is on it.
