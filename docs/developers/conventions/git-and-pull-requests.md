# Git and pull requests

Work is done on a branch and merged into `main` by a pull request on GitHub.

## Branches

A branch is named by the kind of change and what it is about, `<type>/<what-it-does>`, such as `feat/event-seating` or
`fix/dev-entry-nix`. The types are those of the commits below.

When `main` has moved on, it is merged into the branch. No check reads the name of a branch.

## Commits

The first line of a commit is a [conventional commit](https://www.conventionalcommits.org/en/v1.0.0/):
`type(scope): what it does`. The scope is the part of the app, and may be left out:

```text
feat(groups): a membership can be deleted for good, beside removal
```

| Type | For |
|---|---|
| `feat` | Something new |
| `fix` | Something that was wrong |
| `refactor` | The same behaviour, written another way |
| `perf` | The same behaviour, made faster or lighter |
| `chore` | Packages, configuration and other upkeep |
| `docs`, `style`, `test`, `ci` | The docs, looks and formatting, the tests, the workflows |

The body says why, and what the diff does not show. No tool checks the messages.

## Pull requests

### What GitHub enforces

The branch protection of `main` holds everyone to these, admins too. Nothing reaches `main` but by a pull request, and GitHub
merges one only when

- its branch is up to date with `main`,
- the required checks have passed, see [Workflows](workflows.md#which-checks-are-required),
- another developer has approved it. **A push withdraws the approvals it had**, and the last push must be approved by another
  than the one who pushed it, so push what is left before you ask for a review,
- every conversation on it is resolved.

A force push to `main` is refused.

### How it is done here

No setting or workflow checks these:

- The title is written as the first line of a commit.
- Pull requests are merged with a merge commit, `Merge pull request #1034 from vevcom/feat/group-members-at-any-order`, which
  keeps their commits as they are. The settings also allow squash and rebase.
- A pull request has at most one migration for each feature or fix, see
  [Migrations](../database/migrations.md#one-migration-per-feature).
- It changes the docs that describe what it changes, see [Writing docs](../writing-docs.md).

## Stacks

A large change is split into pull requests that build on each other, each with the branch below it as its base. Each then
shows only its own changes.

Put them in a stack on GitHub, with the lowest one going to `main`. The workflows for `main` then run on every one of them. On a
pull request that only has another branch as its base, and is in no stack, they do not, see
[Workflows](workflows.md#on-a-pull-request).

Pull requests of a stack that are merged together come into `main` by one merge commit, that of the highest: the merge commit of
#1058 brought in #1056 below it too.

## What is not committed

`.gitignore` keeps out what belongs to your machine, such as `.env` and `sites.json`. `.env.default` is committed, and holds
values for development alone. The repository is public, so look for a secret yourself before you push.
