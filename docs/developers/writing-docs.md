# Writing docs

The documentation is plain markdown under `docs/`, in the same repository as the code.

**Docs change in the same commit as what they describe**, so the pages of a version of the code
describe that version. A pull request that changes what a page says changes the page.

## Where a page goes

- `docs/users/` is for people who use the website, and is written in Norwegian (bokmål).
- `docs/developers/` is for people and agents who work on the code, and is written in English.

The folder tree is the navigation: a folder is a node of the tree, and a `.md` file is a page.

- Every folder has an `index.md`, which is its landing page. It says what the folder is about and links to
  its pages.
- The tree shows the pages and folders of a folder in the order its `index.md` first links to them, so list them
  in the order a newcomer should read them. One it does not link to comes after the others, by title. Only inline links
  count, such as `[Testing](testing/index.md)`, and not reference links, such as `[Testing][testing]`.
- File and folder names are lower-case with hyphens, such as `writing-docs.md`.
- A page and a folder beside it have different names, since both would have the same address on the site.

## The title

A page starts with exactly one `# ` heading, which is its title in the tree. There is no front matter, and
every other heading is `## ` or lower.

The title of `docs/users/index.md` and of `docs/developers/index.md` is the name of what they document,
Omegaweb, since the site can show the docs of several repositories beside each other.

## Links

- A link to another page is a relative path to its `.md` file, such as `[Testing](testing/index.md)`, so
  it works on GitHub, in an editor and on the site. A link to a folder names its `index.md`.
- Code is named by its path from the root of the repository, in backticks and not as a link, such as
  `src/services/serviceOperation.ts`, since the site serves the pages and not the code.

## The text

- A page says what holds now, in plain words, for a reader who has not seen the code. It holds no history
  of how it came to be.
- The rule comes first, then the reason, then one example from the code.

### A page for users

- `docs/users/` has a folder for each kind of thing a member does, `for-deg-med-verv/` for those who hold an
  office, such as making events or running a committee, with a folder for each subject, and `for-bedrifter/` for the
  users of a company on the career site, who are not members and may not know Omega.
- `for-deg-med-verv/administrasjon.md` has a table of which guide covers which page under **Administrasjon**. A new page
  there gets a row in it.
- A page is for one task. It says in one sentence what it is for, gives the steps as a numbered list, says what the
  reader sees when it worked, and ends with "Hvis det ikke virker".
- A button, a menu entry or a field is written in **bold**, exactly as the site shows it, and a message from the site in
  «guillemets». A change of such a text in `src/` changes the page too, so search `docs/users/` for the old text.

## Seeing a page on the site

Start the app with `npm run docker:dev` and open http://omegaweb.localhost:3000/docs. A page is at the path of its
file, so this one is at `/docs/developers/omegaweb/writing-docs`. Reload to see an edit. See
[The docs](getting-started/development.md#the-docs) for how the pages get there.

## Checking the docs

The workflow `.github/workflows/docs.yml` checks every pull request that touches the docs, `README.md`,
`CLAUDE.md` or `deploy/README.md`, which `README.md` links to. It fails on

- a page that does not start with a `# ` heading, or has more than one, by `markdownlint-cli2` with the
  config in `.markdownlint-cli2.jsonc`,
- a relative link or an anchor that leads nowhere, or a link to a folder, by `lychee`,
- a folder with no `index.md`,
- a file or folder whose name is not lower-case letters, digits and hyphens, with `.md` after it for a file,
- an empty page.

To run the same checks locally, with [lychee](https://github.com/lycheeverse/lychee) installed:

```bash
npx markdownlint-cli2@0.25.0 "docs/**/*.md" README.md CLAUDE.md
lychee --offline --include-fragments --index-files '' docs README.md CLAUDE.md
find docs -mindepth 1 -type d ! -exec test -e '{}/index.md' ';' -print
LC_ALL=C find docs -mindepth 1 \( -type d -name '*[!a-z0-9-]*' -o ! -type d \( ! -name '?*.md' -o -name '*[!a-z0-9-]*.md' \) -o -type f -name '*.md' ! -exec grep -q '[^[:space:]]' '{}' ';' \) -print
```

The first `find` prints the folders that lack an `index.md`, and the second the files and folders with a wrong
name and the empty pages. Both print nothing when all is well.
