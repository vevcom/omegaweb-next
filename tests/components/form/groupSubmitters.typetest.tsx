import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'
import { MigrateGroupSubSubmitter, PensionGroupSubSubmitter } from '@/components/Group/GroupMigrationSubmitters'
import { ManageGroupMembers, ManageGroupMemberships } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'

// The group sub-services' components, given an owner's capabilities bound. Checked by `npx tsc --noEmit` and never
// run, so jest does not match its name. The `@ts-expect-error` lines are the test: tsc fails on any of them that stops
// being an error.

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
const programme = { groupId: 1 }
const members = { groupId: 1, groupOrder: 2, orders: [] }

const committeeMembers = Form.bind(committeeCapabilities.members, { authorizerData: everyEntry })
const committeeOrder = Form.bind(committeeCapabilities.reorderMembers, { authorizerData: group })
// A study programme's titles and admins have no form, and their rules are given the same facts as the others'.
const programmeMembers = Form.bind(studyProgrammeCapabilities.members, {
    authorizerData: {
        addMembers: programme,
        removeMembers: programme,
        setMemberAdmin: programme,
        setMemberTitle: programme,
        destroyMembership: programme,
    },
})
const migration = Form.bind(committeeCapabilities.migration, { authorizerData: { migrateGroup: group } })

// The owner binds the data of every entry's rule, grouped as its capabilities are, and each held to its rule.

// @ts-expect-error -- the data of one entry's rule alone
Form.bind(committeeCapabilities.members, { authorizerData: { addMembers: group } })
// @ts-expect-error -- a rule that needs the group's pension given the group alone
Form.bind(committeeCapabilities.members, { authorizerData: { ...everyEntry, setMemberTitle: { groupId: 1 } } })
Form.bind(studyProgrammeCapabilities.members, {
    // @ts-expect-error -- the entries no form calls are given their rule's data too
    authorizerData: { addMembers: programme, removeMembers: programme, destroyMembership: programme },
})

export const taken = <>
    <ManageGroupMembers capabilities={committeeMembers} reorder={committeeOrder} allowed={allowed} {...members} />
    <ManageGroupMembers capabilities={committeeMembers} allowed={allowed} {...members} />
    <ManageGroupMemberships capabilities={programmeMembers} allowed={allowed} {...members} />
    {/* A type that manages titles offers its memberships too. */}
    <ManageGroupMemberships capabilities={committeeMembers} allowed={allowed} {...members} />

    <MigrateGroup
        capability={Form.under(migration, 'migrateGroup')}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <PensionGroup
        capability={Form.under(migration, 'pension')}
        groupId={1}
        groupName="Gruppe"
        pensioned={false}
        currentOmegaOrder={3}
    />
    {/* The pension's rule needs no data, so the owner's capability is taken as it is. */}
    <PensionGroup
        capability={committeeCapabilities.migration.pension}
        groupId={1}
        groupName="Gruppe"
        pensioned={false}
        currentOmegaOrder={3}
    />
    {/* A page gates a section by the form of the entry it hands on. */}
    <Form.Allowed submitter={Form.implement(PensionGroupSubSubmitter, Form.under(migration, 'pension'))}>knapp</Form.Allowed>
    <Form.Allowed submitter={Form.implement(MigrateGroupSubSubmitter, Form.under(migration, 'migrateGroup'))}>
        knapp
    </Form.Allowed>
</>

export const refused = <>
    {/* @ts-expect-error -- the owner's capabilities whole */}
    <ManageGroupMembers capabilities={committeeCapabilities} allowed={allowed} {...members} />
    {/* @ts-expect-error -- a study programme's titles and admins have no actions, and ManageGroupMembers calls them */}
    <ManageGroupMembers capabilities={programmeMembers} allowed={allowed} {...members} />
    {/* @ts-expect-error -- the members' capabilities where the order's is asked for */}
    <ManageGroupMembers capabilities={committeeMembers} reorder={committeeMembers} allowed={allowed} {...members} />
    <ManageGroupMembers
        capabilities={committeeMembers}
        // @ts-expect-error -- another entry where the order's is asked for
        reorder={Form.under(committeeMembers, 'removeMembers')}
        allowed={allowed}
        {...members}
    />
    {/* @ts-expect-error -- the owner's capabilities with their rules' data still to bind */}
    <ManageGroupMembers capabilities={committeeCapabilities.members} allowed={allowed} {...members} />
    {/* @ts-expect-error -- the migration's capabilities where the members' are asked for */}
    <ManageGroupMemberships capabilities={migration} allowed={allowed} {...members} />

    <MigrateGroup
        // @ts-expect-error -- the pension's capability where the migration's is asked for
        capability={Form.under(migration, 'pension')}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <MigrateGroup
        // @ts-expect-error -- the migration's rule needs the group's facts
        capability={committeeCapabilities.migration.migrateGroup}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <MigrateGroup
        // @ts-expect-error -- stepped down in before the migration's rule was given its data
        capability={Form.under(Form.bind(committeeCapabilities.migration, {}), 'migrateGroup')}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    {/* @ts-expect-error -- a group of capabilities is gated by the form of one of them */}
    <Form.Allowed submitter={migration}>knapp</Form.Allowed>
    {/* @ts-expect-error -- and by a form, not by its capability */}
    <Form.Allowed submitter={Form.under(migration, 'pension')}>knapp</Form.Allowed>
    {/* @ts-expect-error -- the pension's form given the migration's capability */}
    <Form.Allowed submitter={Form.implement(PensionGroupSubSubmitter, Form.under(migration, 'migrateGroup'))}>
        knapp
    </Form.Allowed>
</>

