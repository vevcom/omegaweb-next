import '@ow-server-only'
import { ServiceError } from '@/services/error'
import logger from '@/lib/logger'
import type {
    Class,
    Committee,
    InterestGroup,
    ManualGroup,
    OmegaMembershipGroup,
    StudyProgramme,
} from '@/prisma-generated-pn-types'
import type { GroupWithDumbRelations, GroupWithRelations, RevueSubGroupWithRevueGroup } from '@/services/groups/types'

/**
 * Throwing convenience wrapper around `checkGroupValidity` for the common case where the caller has
 * no special handling for an invalid group and just wants the call to fail.
 * @throws - If the group is invalid, for example groupType committee but no committee relation
 * @returns - The group with the correct relation (better typing)
 */
export function assertGroupValidity<
    CommitteeKeys extends keyof Committee,
    ManualGroupKeys extends keyof ManualGroup,
    ClassKeys extends keyof Class,
    InterestGroupKeys extends keyof InterestGroup,
    OmegaMembershipGroupKeys extends keyof OmegaMembershipGroup,
    StudyProgrammeKeys extends keyof StudyProgramme,
    RevueSubGroupKeys extends keyof RevueSubGroupWithRevueGroup,
    ExtraFields extends object,
>(group: GroupWithDumbRelations<
    CommitteeKeys,
    ManualGroupKeys,
    ClassKeys,
    InterestGroupKeys,
    OmegaMembershipGroupKeys,
    StudyProgrammeKeys,
    RevueSubGroupKeys
> & ExtraFields): ValidatedGroup<
    CommitteeKeys, ManualGroupKeys, ClassKeys, InterestGroupKeys, OmegaMembershipGroupKeys, StudyProgrammeKeys,
    RevueSubGroupKeys, ExtraFields
> {
    const result = checkGroupValidity(group)
    if (!result.valid) {
        throw new ServiceError('SERVER ERROR', 'Ånei, serveren er i en ugyldig tilstand. Kontakt en administrator.')
    }
    return result.group
}

/**
 * WARNING: Make sure that you have actually included the relations in the query.
 * Checks that the group has a relation matching the group type it claims to have. Never
 * throws, but logs an invalid group.
 * @param group - The group to check the validity of
 * @returns - Whether the group is valid, and if so, the group with the correct relation (better typing)
 */
function checkGroupValidity<
    CommitteeKeys extends keyof Committee,
    ManualGroupKeys extends keyof ManualGroup,
    ClassKeys extends keyof Class,
    InterestGroupKeys extends keyof InterestGroup,
    OmegaMembershipGroupKeys extends keyof OmegaMembershipGroup,
    StudyProgrammeKeys extends keyof StudyProgramme,
    RevueSubGroupKeys extends keyof RevueSubGroupWithRevueGroup,
    ExtraFields extends object,
>(group: GroupWithDumbRelations<
    CommitteeKeys,
    ManualGroupKeys,
    ClassKeys,
    InterestGroupKeys,
    OmegaMembershipGroupKeys,
    StudyProgrammeKeys,
    RevueSubGroupKeys
> & ExtraFields): GroupValidityCheck<
    CommitteeKeys, ManualGroupKeys, ClassKeys, InterestGroupKeys, OmegaMembershipGroupKeys, StudyProgrammeKeys,
    RevueSubGroupKeys, ExtraFields
> {
    switch (group.groupType) {
        case 'COMMITTEE':
            if (!group.committee) {
                logger.error(
                    'Group with type committee without committee relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'COMMITTEE',
                    committee: group.committee,
                }
            }
        case 'MANUAL_GROUP':
            if (!group.manualGroup) {
                logger.error(
                    'Group with type manual group without manual group relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'MANUAL_GROUP',
                    manualGroup: group.manualGroup,
                }
            }
        case 'CLASS':
            if (!group.class) {
                logger.error(
                    'Group with type class without class relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'CLASS',
                    class: group.class,
                }
            }
        case 'INTEREST_GROUP':
            if (!group.interestGroup) {
                logger.error(
                    'Group with type interest group without interest group relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'INTEREST_GROUP',
                    interestGroup: group.interestGroup,
                }
            }
        case 'OMEGA_MEMBERSHIP_GROUP':
            if (!group.omegaMembershipGroup) {
                logger.error(
                    'Group with type omega membership group without omega membership group relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'OMEGA_MEMBERSHIP_GROUP',
                    omegaMembershipGroup: group.omegaMembershipGroup,
                }
            }
        case 'STUDY_PROGRAMME':
            if (!group.studyProgramme) {
                logger.error(
                    'Group with type study programme without study programme relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'STUDY_PROGRAMME',
                    studyProgramme: group.studyProgramme,
                }
            }
        case 'REVUE_SUB_GROUP':
            if (!group.revueSubGroup) {
                logger.error(
                    'Group with type revue sub group without revue sub group relation detected',
                    group
                )
                return { valid: false }
            }
            return {
                valid: true,
                group: {
                    ...group,
                    groupType: 'REVUE_SUB_GROUP',
                    revueSubGroup: group.revueSubGroup,
                }
            }
        default:
            logger.error('Group with unknown group type detected', group)
            return { valid: false }
    }
}

type ValidatedGroup<
    CommitteeKeys extends keyof Committee,
    ManualGroupKeys extends keyof ManualGroup,
    ClassKeys extends keyof Class,
    InterestGroupKeys extends keyof InterestGroup,
    OmegaMembershipGroupKeys extends keyof OmegaMembershipGroup,
    StudyProgrammeKeys extends keyof StudyProgramme,
    RevueSubGroupKeys extends keyof RevueSubGroupWithRevueGroup,
    ExtraFields extends object,
> = GroupWithRelations<
    CommitteeKeys,
    ManualGroupKeys,
    ClassKeys,
    InterestGroupKeys,
    OmegaMembershipGroupKeys,
    StudyProgrammeKeys,
    RevueSubGroupKeys
> & Omit<
    ExtraFields,
    'committee' | 'manualGroup' | 'class' | 'interestGroup' | 'omegaMembershipGroup' | 'studyProgramme' | 'revueSubGroup'
>

type GroupValidityCheck<
    CommitteeKeys extends keyof Committee,
    ManualGroupKeys extends keyof ManualGroup,
    ClassKeys extends keyof Class,
    InterestGroupKeys extends keyof InterestGroup,
    OmegaMembershipGroupKeys extends keyof OmegaMembershipGroup,
    StudyProgrammeKeys extends keyof StudyProgramme,
    RevueSubGroupKeys extends keyof RevueSubGroupWithRevueGroup,
    ExtraFields extends object,
> =
    | {
        valid: true,
        group: ValidatedGroup<
            CommitteeKeys, ManualGroupKeys, ClassKeys, InterestGroupKeys, OmegaMembershipGroupKeys,
            StudyProgrammeKeys, RevueSubGroupKeys, ExtraFields
        >,
    }
    | { valid: false }
