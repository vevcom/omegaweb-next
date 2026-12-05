import { committeeMemberSubmitters } from '@/app/(omegaweb)/committees/[shortName]/admin/committeeMemberSubmitters'
import { committeeMigrationSubmitters } from '@/app/(omegaweb)/committees/[shortName]/admin/committeeMigrationSubmitters'
import {
    committeeReorderMembersSubmitter,
} from '@/app/(omegaweb)/committees/[shortName]/admin/committeeMembersOrderSubmitter'
import { studyProgrammeMemberSubmitters } from '@/app/(omegaweb)/admin/study-programmes/[id]/studyProgrammeMemberSubmitters'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import {
    implementGroupMemberSubmitters,
    implementGroupMembershipSubmitters,
} from '@/components/Group/GroupMemberManagementSubmitters'
import { implementGroupMigrationSubmitters } from '@/components/Group/GroupMigrationSubmitters'
import { ManageGroupMembers, ManageGroupMemberships } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import { implementReorderGroupMembersSubmitter } from '@/components/Group/ReorderGroupMembersSubmitter'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'

// The group sub-services' submitters. Checked by `npx tsc --noEmit` and never run, so jest does not match its name.
// The `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

declare const allowed: AllowedCapabilitiesJsObject<
    'removeMembers' | 'setMemberAdmin' | 'setMemberTitle' | 'destroyMembership'
>
const group = { groupId: 1, pensioned: false }
const everyEntry = {
    addMembers: group,
    removeMembers: group,
    setMemberAdmin: group,
    setMemberTitle: group,
    destroyMembership: group,
}
const members = { groupId: 1, groupOrder: 2, orders: [] }

// The factories take an owner's implementation of their sub-contract, and nothing else.

implementGroupMemberSubmitters(committeeCapabilities.members)
// @ts-expect-error -- a type whose titles and admins have no actions offers the memberships alone
implementGroupMemberSubmitters(studyProgrammeCapabilities.members)
implementGroupMembershipSubmitters(studyProgrammeCapabilities.members)
// @ts-expect-error -- another sub-contract's implementation
implementGroupMemberSubmitters(committeeCapabilities.migration)
// @ts-expect-error -- the owner's capabilities whole
implementGroupMigrationSubmitters(committeeCapabilities)
implementReorderGroupMembersSubmitter(committeeCapabilities.reorderMembers)
// @ts-expect-error -- the capability of another entry
implementReorderGroupMembersSubmitter(committeeCapabilities.members.removeMembers)

const committeeMembers = Form.boundSubmitters(committeeMemberSubmitters, { authorizerData: everyEntry })
const migration = Form.boundSubmitters(committeeMigrationSubmitters, { authorizerData: { migrateGroup: group } })

export const bound = <>
    <ManageGroupMembers
        submitters={committeeMembers}
        reorder={Form.boundSubmitters(committeeReorderMembersSubmitter, { authorizerData: group })}
        allowed={allowed}
        {...members}
    />
    <ManageGroupMembers submitters={Form.boundSubmitters(committeeMemberSubmitters, {
        // @ts-expect-error -- the data of every entry's rule is given, grouped as the submitters are
        authorizerData: { addMembers: group },
    })} allowed={allowed} {...members} />
    <ManageGroupMembers submitters={Form.boundSubmitters(committeeMemberSubmitters, {
        // @ts-expect-error -- and held to each rule
        authorizerData: { ...everyEntry, setMemberTitle: { groupId: 1 } },
    })} allowed={allowed} {...members} />
    {/* @ts-expect-error -- a study programme's submitters offer no titles and admins to manage */}
    <ManageGroupMembers submitters={Form.boundSubmitters(studyProgrammeMemberSubmitters, {
        authorizerData: { addMembers: { groupId: 1 }, removeMembers: { groupId: 1 }, destroyMembership: { groupId: 1 } },
    })} allowed={allowed} {...members} />
    <ManageGroupMemberships submitters={Form.boundSubmitters(studyProgrammeMemberSubmitters, {
        authorizerData: { addMembers: { groupId: 1 }, removeMembers: { groupId: 1 }, destroyMembership: { groupId: 1 } },
    })} allowed={allowed} {...members} />
    {/* A type that manages titles offers its memberships too. */}
    <ManageGroupMemberships submitters={committeeMembers} allowed={allowed} {...members} />
    {/* @ts-expect-error -- the order's submitter where the members' are asked for */}
    <ManageGroupMembers submitters={committeeMembers} reorder={committeeMembers} allowed={allowed} {...members} />

    <MigrateGroup
        submitter={Form.under(migration, 'migrateGroup')}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <PensionGroup
        submitter={Form.under(migration, 'pension')}
        groupId={1}
        groupName="Gruppe"
        pensioned={false}
        currentOmegaOrder={3}
    />
    <MigrateGroup
        // @ts-expect-error -- the pension's submitter where the migration's is asked for
        submitter={Form.under(migration, 'pension')}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    {/* @ts-expect-error -- the migration's rule needs the group's facts */}
    <PensionGroup submitter={Form.under(Form.boundSubmitters(committeeMigrationSubmitters, {}), 'pension')}
        groupId={1}
        groupName="Gruppe"
        pensioned={false}
        currentOmegaOrder={3}
    />
    {/* @ts-expect-error -- a group of submitters is gated by one of them */}
    <Form.Allowed submitter={migration}>knapp</Form.Allowed>
</>
