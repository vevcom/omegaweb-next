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
- File and folder names are lower-case with hyphens, such as `writing-docs.md`.

## The title

A page starts with exactly one `# ` heading, which is its title in the tree. There is no front matter, and
every other heading is `## ` or lower.

## Links

- A link to another page is a relative path to its `.md` file, such as `[For developers](index.md)`, so
  it works on GitHub, in an editor and on the site. A link to a folder names its `index.md`.
- Code is named by its path from the root of the repository, in backticks and not as a link, such as
  `src/services/serviceOperation.ts`, since the site serves the pages and not the code.

## The text

- A page says what holds now, in plain words, for a reader who has not seen the code. It holds no history
  of how it came to be.
- The rule comes first, then the reason, then one example from the code.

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
