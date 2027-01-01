import type { Revue } from '@/prisma-generated-pn-types'

/** What of a revue decides what everyone is shown of it. */
type RevueWithSecrets = Pick<
    Revue,
    | 'id' | 'year' | 'name' | 'releaseTime' | 'themeSecret'
    | 'themeBackground' | 'themePrimary' | 'themeSecondary' | 'themeAccent'
>

export const revueLib = { isReleased, shownToAll } as const

/** A revue is released once its release time has passed, and never while it has none. */
function isReleased({ releaseTime }: Pick<Revue, 'releaseTime'>, now: Date) {
    return releaseTime !== null && releaseTime.getTime() <= now.getTime()
}

/**
 * A revue as everyone may be shown it: until the release it goes by its year, and a secret palette is null, which
 * is painted with the static theme.
 */
function shownToAll(revue: RevueWithSecrets, now: Date) {
    const released = isReleased(revue, now)
    const { id, year, releaseTime, themeBackground, themePrimary, themeSecondary, themeAccent } = revue
    return {
        id,
        year,
        name: released ? revue.name : `Omegarevyen ${year}`,
        released,
        releaseTime,
        palette: released || !revue.themeSecret
            ? { themeBackground, themePrimary, themeSecondary, themeAccent }
            : null,
    }
}
