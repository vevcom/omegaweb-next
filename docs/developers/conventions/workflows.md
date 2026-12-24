# Workflows

The GitHub workflows are in `.github/workflows/`, one file each.

## On a pull request

| Workflow | When | What it does |
|---|---|---|
| `lint` | A pull request to `main`, and a push to it | Runs `npm run lint` and `npm run lint:style` |
| `tests` | The same | Runs `npm run docker:test` with `.env.default` as `.env` |
| `migrations` | The same | Applies every migration to an empty database, and fails when the Prisma schema and the migrations do not say the same |
| `build` | The same | Builds the two production images, `prod` and `tools`, and pushes neither |
| `manifests` | The same, when `deploy/` changes | Builds each overlay in `deploy/overlays/` and checks it against the Kubernetes schemas |
| `docs` | A pull request to any branch, when the docs change | Checks the pages, see [Writing docs](../writing-docs.md#checking-the-docs) |
| `claude review` | A pull request to any branch, when it is opened or marked ready for review | Has Claude review it, and posts the review as one comment |

**A pull request to another branch than `main` is linted, tested and built only when it is in a GitHub stack** whose lowest
pull request goes to `main`. The workflows for `main` then run on it as on the lowest one, from when it is added to the stack
and at every push. Outside a stack only `docs` and `claude review` run on it, so run the checks yourself before you ask for a
review. See [Stacks](git-and-pull-requests.md#stacks).

`claude review` runs once and not again when you push. It skips a draft, a pull request by a bot and one from a fork.

When `migrations` fails on the last step, the schema was changed without a migration, see
[Migrations](../database/migrations.md).

### Which checks are required

A pull request is merged into `main` only when these checks have passed. The names are those GitHub shows, which are the names
of the jobs:

| Check | Workflow |
|---|---|
| `lint` | `lint` |
| `tests` | `tests` |
| `migrations` | `migrations` |
| `images (prod)` and `images (tools)` | `build` |

The others are not required: `docs`, `validate` of the workflow `manifests` and `review` of `claude review`. GitHub lets a pull
request be merged when one of them has failed, so look at them yourself.

## On a release

`release` runs when a GitHub release is published:

1. It bakes in the list of versions.
2. It builds the images and pushes them as `ghcr.io/vevcom/omegaweb-next` and `ghcr.io/vevcom/omegaweb-next-tools`, tagged with
   the tag of the release.
3. It opens a pull request on vivat that points production at the release, and moves these docs on the docs server to it.
   Merging that one deploys both. While vivat has no docs server, the step says so in its log and moves only production.

A pre-release stops after the second step, so its images can be tried by hand. The tag may hold only letters, digits, `.`, `_`
and `-`, or the last step fails. See [Production](../production/index.md).

## Dependabot

Dependabot opens pull requests every week, set up in `.github/dependabot.yml`: one with the minor and patch versions of the npm
packages, one with the major ones, and those of the Docker images.
