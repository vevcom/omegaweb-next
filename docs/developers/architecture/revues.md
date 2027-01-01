# Revues

A revue (`src/services/revue/`) has a name, an article with a cover image, and a palette its pages are painted with. They are
secret until the revue is released. Its groups and their members never are, see [Groups](groups.md#revue-groups).

## The release

A revue is released once its `releaseTime` has passed, and not while it has none. `revueLib.isReleased` in `lib.ts` says so,
and everything that asks goes through it. Nothing is written at the release and no worker runs.

Until then the revue goes by "Omegarevyen" and its year, and a link to it goes to its teaser, for a revue admin too:
`revueMainLink` in `src/app/(revue)/_lib/` gives the link. The teaser is a second article of the revue, which everyone reads
before and after the release. It counts down to the release on the server's clock and then takes the reader to the revue.

`themeSecret` says whether the palette is secret until the release. While it is, the revue's pages have the static theme.

## Who reads what

**The service decides what a reader is given**, and a page never leaves a secret out itself:

- `read` and `readMany`, and the reads of the revue's groups that everyone may do, give a revue as
  `revueLib.shownToAll` makes it: the name to show, the palette or null, and no article. They answer everyone alike, so a revue
  admin gets the same.
- `readWithSecrets` gives the revue's own name, its palette and its article. Its authorizer, `revueReleasedOrAdmin`, lets in
  everyone once the revue is released, and a `REVUE_ADMIN` also before.
- `readManyWithSecrets` is for the administration, and lets in a `REVUE_ADMIN` alone.

A new read that everyone may do and that holds something of a revue selects `shownRevueSelector` and hands the revue to
`shownToAll`.
