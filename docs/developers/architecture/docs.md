# The docs service

The app shows this documentation at `/docs` on Omega's site, for everyone. The pages are read from a docs
server, which only serves markdown files, and the app gives them the site's styling. So the docs of several
repositories can be shown together, in the version that whoever runs the server mounts there.

The service is `src/services/docs/`, and its pages are under `src/app/(omegaweb)/docs/`. The tabs and the tree are in
the layout of `[tab]`, so they stay as they are, with their scroll position and open folders, when a reader goes to
another page of the tab. The tree is read again when the browser loads the site anew or the reader changes tab.

`DocsTree.tsx` marks the page from the path, brings it into view and opens the folders on the way to it. On the tab's
own page it opens the source, where the tab has only one. On a phone the tree is in the menu the admin pages have too,
`src/app/_components/SlideInMenu/SlideInMenu.tsx`.

## The docs server

`DOCS_URL` is its address. Without it there are no docs, and `/docs` is a 404. The server is any static file
server that lists a folder as nginx does with `autoindex_format json`, over this tree:

```
/users/<source>/...
/developers/<source>/...
```

A source is the docs of one repository, such as `omegaweb`. Below it the rules of
[Writing docs](../writing-docs.md) hold. The server of the dev stack is described in
[Development](../getting-started/development.md#the-docs).

## The tree and the address of a page

- A folder and its `index.md` are one, so `/developers/omegaweb/architecture/index.md` is shown at
  `/docs/developers/omegaweb/architecture`. A folder without one shows a list of what is in it.
- Every other page has its file's path without `.md`.
- A title is the page's first `# ` heading, and a source's is that of its `index.md`.
- The pages and folders of a folder are in the order its `index.md` first links to each of them. Those it does not link
  to come after, by title. A link to something further down in a folder is no link to the folder. The sources of a tab
  have no `index.md` above them, so they are ordered by title.
- A file or folder whose name breaks the rules is left out, and so are folders more than `docsMaxDepth` deep, and what is
  neither a file nor a folder, such as a broken symlink.
- A path is checked name by name before anything is asked of the server, so nothing outside the two tabs can be
  asked for. A path the tree does not have is a 404.

The titles are in the pages, so the tree of a tab is made from all its pages. In production every answer is kept in
Next's fetch cache for `docsRevalidateSeconds`, five minutes, so a view asks the server for nothing it has already
given. A new version of the docs shows after at most those five minutes and one more view. In development nothing is kept.

An answer with status 200 is kept whatever its body. So a wrong body is shown until the server is asked again, and
pages that are kept are shown also while the server is down.

A kept answer that has gone old is still served, while Next asks the server again in the background. `docsTimeoutMs` does
not hold for that request, and a failure of it is not in the app's log: Next writes one that gets no answer to the
console of the process, and says nothing of a status other than 200. The old answer is then kept on, and the next
view asks again. So docs that stay old with nothing in the log may mean that the server is down.

## From markdown to html

`docsHtml` in `src/services/docs/docsHtml.ts` renders a page with `markdownToSafeHtml`, and then changes four things in
the safe html:

- A link to a heading of the page itself gets the page's address before the `#`. `DocsArticle.tsx` follows every link of
  the app through Next's router, since Back does not work over an anchor the browser follows by itself. On Back and
  Forward within a page it scrolls to the anchor of the address, or to the top.
- A relative link to a `.md` file becomes the address of that page. It is read as it stands in the repository, where
  `docs/users/` and `docs/developers/` lie side by side, so a link may lead from one to the other in the same source.
  Any other relative link becomes plain text, and an absolute link stays.
- A heading gets the id GitHub gives it, which is the one `lychee` checks the anchors of links against. No two headings of a
  page have the same id.
- An image becomes its alt text, since the docs hold no images.

The title is part of the html, so the page does not write it again.

## When something fails

One fault does not take a tab down. Each is logged with its address and its cause, and the rest is shown:

- A page whose title cannot be read, since it has no `# ` heading or its request fails, is in the tree under its file
  name. A folder with such an `index.md` is there under its own name. Where the request failed, what is in the folder
  is ordered by title.
- An `index.md` that is longer than `docsIndexMaxLength`, or too deeply nested, is not read for its links. Its folder
  keeps its title, and what is in it is ordered by title.
- A folder that cannot be listed is left out of the tree.

Where something could not be read, or folders are left out for being too deep, `readTree` says that the tree is not
`whole`, and the menu says so above it.

Two faults are a `SERVER ERROR`: the tab itself cannot be listed, or the page that is asked for cannot be shown. The
first is shown below the tabs, so the other tab can still be reached, and the tree is back when the site is loaded
anew. `/docs` itself asks the server for nothing, and goes to the first tab also while the server is down. The second
is shown beside the tree. It is also what a page below a folder that cannot be listed gives, since nobody knows
that it does not exist.

An answer has failed when its status is not 200, when it is a redirect, when a listing has another form, or when it
takes longer than `docsTimeoutMs`. All of a tree must be read within `docsTreeTimeoutMs`, and what is not read by then has
failed. A page whose html would be longer than `docsHtmlMaxLength`, or that is nested too deeply to render, cannot be shown.
