import { createSelection } from '@/services/createSelection'
import { userCardSelection, userPartitions } from '@/services/users/constants'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import type { ClassLevel, GroupType, Membership, OmegaMembershipLevel, Prisma } from '@/prisma-generated-pn-types'
import type { GroupTypeInfo } from './types'

/**
 * A object that describes the different group types in a friendly way
 */
export const groupTypesConfig = {
    OMEGA_MEMBERSHIP_GROUP: {
        name: 'Medlemsgruppe',
        namePlural: { nb: 'Medlemsgrupper', nn: 'Medlemsgrupper', en: 'Membership groups' },
        description: 'Grupper som beskriver hvilken tilknytning en bruker har til Sct. Omega Broderskab'
    },
    CLASS: {
        name: 'Klasse',
        namePlural: { nb: 'Klasser', nn: 'Klassar', en: 'Years' },
        description: 'Klasse på universitetet'
    },
    STUDY_PROGRAMME: {
        name: 'Studieprogram',
        namePlural: { nb: 'Studieprogrammer', nn: 'Studieprogram', en: 'Study programmes' },
        description: 'Studieprogram på NTNU'
    },
    COMMITTEE: {
        name: 'Komité',
        namePlural: { nb: 'Komitéer', nn: 'Komitear', en: 'Committees' },
        description: 'Komitéer i Sct. Omega Broderskab'
    },
    INTEREST_GROUP: {
        name: 'Interessegruppe',
        namePlural: { nb: 'Interessegrupper', nn: 'Interessegrupper', en: 'Interest groups' },
        description: 'Interessegrupper i Sct. Omega Broderskab'
    },
    MANUAL_GROUP: {
        name: 'Andre grupper',
        namePlural: { nb: 'Andre grupper', nn: 'Andre grupper', en: 'Other groups' },
        description: 'Øvrige grupper'
    },
    REVUE_SUB_GROUP: {
        name: 'Revyundergruppe',
        namePlural: { nb: 'Revyundergrupper', nn: 'Revyundergrupper', en: 'Revue subgroups' },
        description: 'Undergrupper i Omegarevyen'
    },
} as const satisfies Record<GroupType, GroupTypeInfo>

/**
 * The class levels in the order a user moves through them. The class bump moves a user to the next
 * level in this list; GRADUATED is last and terminal.
 */
export const CLASS_LEVEL_ORDERING = [
    'ONE',
    'TWO',
    'THREE',
    'FOUR',
    'FIVE',
    'GRADUATED',
] as const satisfies readonly ClassLevel[]

/** `year` is the class as a number, for a table column, and null once graduated. */
export const ClassLevelConfig = {
    ONE: { name: '1. klasse', year: 1 },
    TWO: { name: '2. klasse', year: 2 },
    THREE: { name: '3. klasse', year: 3 },
    FOUR: { name: '4. klasse', year: 4 },
    FIVE: { name: '5. klasse', year: 5 },
    GRADUATED: { name: 'Uteksaminert', year: null },
} as const satisfies Record<ClassLevel, { name: string, year: number | null }>

export const OmegaMembershipLevelConfig = {
    SOELLE: {
        name: 'Soelle',
        description: 'Avsky!'
    },
    SYSKEN: {
        name: 'Sysken',
        description: 'Broder uudaf Sct. Omega Broderskab'
    },
    DEN_GEMENE_HOB: {
        name: 'Den gemene hob',
        description: 'Ekstern bruker som ikke er medlem av Omega'
    }
} as const satisfies Record<OmegaMembershipLevel, {
        name: string,
        description: string
    }>

export const OMEGA_MEMBERSHIP_LEVEL_RANKING: OmegaMembershipLevel[] = [
    'DEN_GEMENE_HOB',
    'SOELLE',
    'SYSKEN',
]

export const groupsWithRelationsIncluder = {
    committee: { select: { name: true } },
    manualGroup: { select: { name: true } },
    class: { select: { level: true } },
    interestGroup: { select: { name: true } },
    omegaMembershipGroup: { select: { omegaMembershipLevel: true } },
    studyProgramme: { select: { name: true } },
    revueSubGroup: { select: { revueGroup: { select: { name: true } } } },
} as const satisfies Prisma.GroupInclude

export const groupsExpandedIncluder = {
    ...groupsWithRelationsIncluder,
    memberships: {
        take: 1,
        orderBy: {
            order: 'asc'
        },
        select: {
            order: true
        }
    },
    _count: {
        select: {
            memberships: { where: { active: true, user: userPartitions.unarchived } },
        },
    },
} as const satisfies Prisma.GroupInclude

export const readGroupsOfUserIncluder = {
    class: true,
    committee: true,
    interestGroup: true,
    manualGroup: true,
    omegaMembershipGroup: true,
    studyProgramme: true,
    revueSubGroup: { include: { revueGroup: { select: { name: true } } } },
} as const satisfies Prisma.GroupInclude

export const membershipFieldsToExpose = [
    'active',
    'order',
    'groupId',
    'admin'
] as const satisfies (keyof Membership)[]
export const membershipFilterSelection = createSelection([...membershipFieldsToExpose])

/**
 * A membership together with the user it belongs to, as the common `readMembers` operation
 * returns it. The profile image is resolved against the default profile image at read time.
 */
export const groupMembershipIncluder = {
    user: {
        select: {
            ...userCardSelection,
            image: { include: expandedImageIncluder },
        }
    }
} as const satisfies Prisma.MembershipInclude
