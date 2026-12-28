import type { Models } from '@/prisma8-generated/contract.d'
import type { Shape } from '@prisma/orm-postgres/components/runtime'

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

type NameOfUser = { '+': 'firstname' | 'lastname' | 'username' }

export type DotExpanded = Shape<Models.public_Dot, { user: NameOfUser, accuser: NameOfUser }> & DotExpansion
