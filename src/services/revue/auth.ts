import { revueLib } from './lib'
import { Require } from '@/auth/authorizer/Require'
import type { Revue } from '@/prisma-generated-pn-types'

export const revueAdmin = Require.permission('REVUE_ADMIN')

const revueReleased = Require.custom<Pick<Revue, 'releaseTime'>>(
    revue => revueLib.isReleased(revue, new Date()),
    { errorMessage: 'Revyen er ikke sluppet ennå' },
)

/** Everyone once the revue is released, and a revue admin also before. */
export const revueReleasedOrAdmin = Require.anyOf(revueReleased, revueAdmin)

export const revueAuth = {
    updateArticle: revueAdmin,
    updateTeaserArticle: revueAdmin,
} as const
