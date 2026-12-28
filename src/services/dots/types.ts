import type { dotUserFields } from './constants'
import type { Models, Shape } from '@/prisma/prisma8/types'

/**
 * The infered fields of a dot. None of them are stored on the dot itself - they are calculated from
 * all the dots of the user together with the freeze periods, see expandDots.
 */
export type DotExpansion = {
    /**
     * An array of dot value length with expiry time of each dot value.
     * The 0th index is the first dot value, the 1st index is the second dot value, and so on.
     */
    expiryForEachDotValue: Date[],
    /**
     * between 0 and value of dot
    */
    valueLeft: number,
}

type DotUser = { '+': typeof dotUserFields[number] }

export type DotExpanded = Shape<Models.public_Dot, { user: DotUser, accuser: DotUser }> & DotExpansion
