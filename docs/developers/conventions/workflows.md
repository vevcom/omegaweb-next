# Workflows

The GitHub workflows are in `.github/workflows/`, one file each.

## On a pull request

| Workflow | What it means when it fails |
|---|---|
| `lint` | The types do not hold, which `npx tsc --noEmit` checks, also in the tests, or ESLint or the linting of the styles found an error, see [Lint](lint.md) |
| `tests` | A test failed, or the tests could not start, see [Testing](../testing/index.md) |
| `migrations` | The migrations do not apply to an empty database, or the schema was changed without one, see [Migrations](../database/migrations.md) |
| `build` | One of the two production images does not build |
| `manifests` | An overlay in `deploy/overlays/` does not build, or does not fit the Kubernetes schemas |
| `app` | The Android or the iOS project of the sites' apps does not build, or a plugin or Capacitor was changed without what follows in `native/`, see [Checking that the apps build](../architecture/native-app.md#checking-that-the-apps-build) |
| `docs` | A page breaks a rule of [Writing docs](../writing-docs.md#checking-the-docs) |
| `claude review` | The review could not be made. What it finds is in its comment, and does not make it fail |

When each runs is under `on:` in its file, and an `if:` on its job says what it leaves out: `claude review` skips a draft, a
pull request by a bot and one from a fork.

**A pull request to another branch than `main` is linted, tested and built only when it is in a GitHub stack** whose lowest
pull request goes to `main`. The workflows for `main` then run on it as on the lowest one, from when it is added to the stack
and at every push. Outside a stack only `docs` and `claude review` run on it, so run the checks yourself before you ask for a
review. See [Stacks](git-and-pull-requests.md#stacks).

`claude review` reads a pull request once, and not again when you push.

### Which checks are required

A pull request is merged into `main` only when these checks have passed. The names are those GitHub shows, which are the names
of the jobs:

| Check | Workflow |
|---|---|
| `lint` | `lint` |
| `tests` | `tests` |
| `migrations` | `migrations` |
| `images (prod)` and `images (tools)` | `build` |

The others are not required: `docs`, `validate` of the workflow `manifests`, `android` and `ios` of `app`, and `review` of
`claude review`. GitHub lets a pull request be merged when one of them has failed, so look at them yourself.

## On a release

`release` runs when a GitHub release is published. It builds the two production images and pushes them under the tag of the
release, and then opens a pull request on vivat that moves production, and these docs on the docs server, to the release. Merging
that one deploys both. A pre-release only pushes its images, so they can be tried by hand. The steps are in
`.github/workflows/release.yml`. See [Production](../production/index.md).

## Dependabot

Dependabot opens the pull requests that bump the packages and the Docker images. `.github/dependabot.yml` says how often, and
which of them come together.
