import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { Form } from '@/components/Form/Form'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { studyProgrammeClientCapabilities } from '@/capabilities/groups/studyProgrammes/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { MigrateGroupSubmitter, PensionGroupSubmitter } from '@/components/Group/GroupMigrationSubmitters'
import { ManageGroupMembers, ManageGroupMemberships } from '@/components/Group/ManageGroupMembers'
import MigrateGroup from '@/components/Group/MigrateGroup'
import PensionGroup from '@/components/Group/PensionGroup'
import type { GroupFrameProps } from '@/components/Group/GroupFrame'

// The group sub-services' components, given an owner's capabilities bound. Checked by `npx tsc --noEmit` and never
// run, so jest does not match its name. The `@ts-expect-error` lines are the test: tsc fails on any of them that stops
// being an error.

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
const frame: GroupFrameProps = { as: 'section', className: 'frame', heading: <h2>Gruppe</h2> }

const committeeMembers = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
    authorizerData: everyEntry,
})
const committeeOrder = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'reorderMembers'), {
    authorizerData: group,
})
// A study programme's titles and admins have no form, and their authorizers are given the same facts as the others'.
const programmeMembers = ClientCapabilities.bind(ClientCapabilities.under(studyProgrammeClientCapabilities, 'members'), {
    authorizerData: {
        addMembers: programme,
        removeMembers: programme,
        setMemberAdmin: programme,
        setMemberTitle: programme,
        destroyMembership: programme,
    },
})
const migration = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'migration'), {
    authorizerData: { migrateGroup: group },
})

// The owner binds the data of every entry's authorizer, grouped as its capabilities are, and each held to its authorizer.

ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
    // @ts-expect-error -- the authorizer data of one entry alone
    authorizerData: { addMembers: group },
})
ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
    // @ts-expect-error -- an authorizer that needs the group's pension given the group alone
    authorizerData: { ...everyEntry, setMemberTitle: { groupId: 1 } },
})
ClientCapabilities.bind(ClientCapabilities.under(studyProgrammeClientCapabilities, 'members'), {
    // @ts-expect-error -- the entries no form calls are given their authorizer's data too
    authorizerData: { addMembers: programme, removeMembers: programme, destroyMembership: programme },
})

export const taken = <>
    <ManageGroupMembers capabilities={committeeMembers} reorder={committeeOrder} {...members} />
    <ManageGroupMembers capabilities={committeeMembers} {...members} />
    <ManageGroupMembers capabilities={committeeMembers} frame={frame} {...members} />
    <ManageGroupMemberships capabilities={programmeMembers} {...members} />
    {/* A type that manages titles offers its memberships too. */}
    <ManageGroupMemberships capabilities={committeeMembers} {...members} />

    <MigrateGroup
        capability={ClientCapabilities.under(migration, 'migrateGroup')}
        frame={frame}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <PensionGroup
        capability={ClientCapabilities.under(migration, 'pension')}
        frame={frame}
        groupId={1}
        groupName="Gruppe"
        pensioned={false}
        currentOmegaOrder={3}
    />
    {/* The pension's authorizer needs no data, so the owner's capability is stepped down to with nothing bound. */}
    <PensionGroup
        capability={ClientCapabilities.under(ClientCapabilities.under(committeeClientCapabilities, 'migration'), 'pension')}
        frame={frame}
        groupId={1}
        groupName="Gruppe"
        pensioned={false}
        currentOmegaOrder={3}
    />
    {/* A gate takes the form given the capability of its entry. */}
    <Form.Allowed
        submitter={Submitter.setCapability(PensionGroupSubmitter, ClientCapabilities.under(migration, 'pension'))}
    >knapp</Form.Allowed>
    <Form.Allowed
        submitter={Submitter.setCapability(MigrateGroupSubmitter, ClientCapabilities.under(migration, 'migrateGroup'))}
    >
        knapp
    </Form.Allowed>
</>

export const refused = <>
    {/* @ts-expect-error -- the owner's capabilities whole */}
    <ManageGroupMembers capabilities={committeeClientCapabilities} {...members} />
    {/* @ts-expect-error -- a study programme's titles and admins have no actions, and ManageGroupMembers calls them */}
    <ManageGroupMembers capabilities={programmeMembers} {...members} />
    {/* @ts-expect-error -- the members' capabilities where the order's is asked for */}
    <ManageGroupMembers capabilities={committeeMembers} reorder={committeeMembers} {...members} />
    <ManageGroupMembers
        capabilities={committeeMembers}
        // @ts-expect-error -- another entry where the order's is asked for
        reorder={ClientCapabilities.under(committeeMembers, 'removeMembers')}
        {...members}
    />
    {/* @ts-expect-error -- the owner's capabilities with their authorizers' data still to bind */}
    <ManageGroupMembers capabilities={ClientCapabilities.under(committeeClientCapabilities, 'members')} {...members} />
    {/* @ts-expect-error -- the capabilities as the service gives them, which ClientCapabilities.from did not make */}
    <ManageGroupMembers capabilities={committeeCapabilities.members} {...members} />
    {/* @ts-expect-error -- the migration's capabilities where the members' are asked for */}
    <ManageGroupMemberships capabilities={migration} {...members} />

    <MigrateGroup
        // @ts-expect-error -- the pension's capability where the migration's is asked for
        capability={ClientCapabilities.under(migration, 'pension')}
        frame={frame}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <MigrateGroup
        // @ts-expect-error -- the migration's authorizer needs the group's facts
        capability={ClientCapabilities.under(
            ClientCapabilities.under(committeeClientCapabilities, 'migration'),
            'migrateGroup',
        )}
        frame={frame}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    <MigrateGroup
        // @ts-expect-error -- stepped down in before the migration's authorizer was given its data
        capability={ClientCapabilities.under(
            ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'migration'), {}),
            'migrateGroup',
        )}
        frame={frame}
        groupId={1}
        groupOrder={2}
        currentOmegaOrder={3}
        candidates={[]}
    />
    {/* @ts-expect-error -- a group of capabilities is gated by the form of one of them */}
    <Form.Allowed submitter={migration}>knapp</Form.Allowed>
    {/* @ts-expect-error -- and by a form, not by its capability */}
    <Form.Allowed submitter={ClientCapabilities.under(migration, 'pension')}>knapp</Form.Allowed>
    <Form.Allowed
        // @ts-expect-error -- the pension's form given the migration's capability
        submitter={Submitter.setCapability(PensionGroupSubmitter, ClientCapabilities.under(migration, 'migrateGroup'))}
    >
        knapp
    </Form.Allowed>
</>

