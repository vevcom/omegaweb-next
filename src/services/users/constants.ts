import { createSelection } from '@/services/createSelection'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import type { ClassLevel, OmegaMembershipLevel, Prisma, Sex, User } from '@/prisma-generated-pn-types'
import type { UserPartition } from './types'

export const maxNumberOfGroupsInFilter = 7

export const activeClassLevels = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'] as const satisfies ClassLevel[]
export const admittedMembershipLevels = ['SOELLE', 'SYSKEN'] as const satisfies OmegaMembershipLevel[]

/**
 * Users by whether they are archived, as filters. Reads of everyone except the archived users are for
 * admins and for server code resolving recipients and owners. Only reads that ask for archived users
 * get them.
 */
export const userPartitions = {
    unarchived: {
        archived: false,
    },
    archived: {
        archived: true,
    },
} as const satisfies Partial<Record<UserPartition, Prisma.UserWhereInput>>

export const userBasicFields = ['id', 'username', 'firstname', 'lastname'] as const satisfies (keyof User)[]

/**
 * What a member may see of another member.
 */
export const userProfileFields = [
    ...userBasicFields,
    'email',
    'sex',
    'relationshipStatus',
    'relationshipStatusText',
] as const satisfies (keyof User)[]

/**
 * Only for the user themselves and USERS_ADMIN.
 */
export const userPrivateFields = [
    ...userProfileFields,
    'theme',
    'mobile',
    'emailVerified',
    'acceptedTerms',
    'allergies',
    'studentCard',
    'imageConsent',
    'createdAt',
    'updatedAt',
] as const satisfies (keyof User)[]

export const userBasicSelection = createSelection([...userBasicFields])

export const userCardSelection = {
    ...userBasicSelection,
    flairs: {
        select: {
            id: true,
            rank: true,
            colorR: true,
            colorG: true,
            colorB: true,
            image: { include: expandedImageIncluder },
        },
    },
} as const satisfies Prisma.UserSelect

export const userPrivateSelection = {
    ...userCardSelection,
    ...createSelection([...userPrivateFields]),
} as const satisfies Prisma.UserSelect

export const sexConfig = {
    MALE: {
        title: 'Broder',
        pronoun: 'Hands',
        label: 'Mann',
    },
    FEMALE: {
        title: 'Syster',
        pronoun: 'Hendes',
        label: 'Kvinne',
    },
    OTHER: {
        title: 'Sysken',
        pronoun: 'Hends',
        label: 'Annet',
    }
} as const satisfies Record<Sex, { title: string, pronoun: string, label: string }>

export const relationshipStatusConfig = {
    SINGLE: {
        label: 'Singel'
    },
    TAKEN: {
        label: 'I et forhold'
    },
    ITS_COMPLICATED: {
        label: 'Det er komplisert'
    },
    NOT_SPECIFIED: {
        label: 'Ikke spesifisert'
    }
}
