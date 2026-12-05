import {
    CommitteeSpaceAdmin,
    committeeSpaceAdminSubmitters,
} from '@/app/(omegaweb)/committees/[shortName]/chat/committeeSpaceAdmin'
import {
    ManualSpaceAdmin,
    manualSpaceAdminSubmitters,
    manualSpaceNameSubmitters,
} from '@/app/(omegaweb)/admin/chat-spaces/[spaceId]/manualSpaceAdmin'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { implementSpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
import {
    implementChatSpaceNameSubmitters,
    implementChatSpaceSubmitters,
} from '@/components/Chat/SpaceAdmin/SpaceSubSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { implementChatSpaceName, implementChatSpaces } from '@/services/chat/spaces/implement'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const groupAdmin = Require.groupAdmin()
const permission = Require.permission('MANUAL_CHAT_SPACE_ADMIN')
const ofGroup = z.object({ groupId: z.number() })

const ownerContract = defineContract('chatSpaceOwner', {
    chatSpace: chatSpaceContract.implement({
        implementationParams: ofGroup,
        authorizers: {
            read: groupAdmin,
            readMembers: groupAdmin,
            readRooms: groupAdmin,
            destroy: groupAdmin,
            readAddableUsers: groupAdmin,
            addMembers: groupAdmin,
            removeMembers: groupAdmin,
            createRoom: groupAdmin,
            updateRoom: groupAdmin,
            destroyRoom: groupAdmin,
            addRoomMembers: groupAdmin,
            removeRoomMembers: groupAdmin,
        },
    }),
    chatSpaceName: chatSpaceNameContract.implement({ authorizers: { update: permission } }),
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: ofGroup,
        authorizers: { readDoubleLevelMatrix: groupAdmin, updateRegularLevel: groupAdmin, updateAdminLevel: groupAdmin },
    }),
})

const byGroup = {
    authorizerData: ({ implementationParams }: { implementationParams: { groupId: number } }) => implementationParams,
}

const ruleData = {
    read: byGroup,
    readMembers: byGroup,
    readRooms: byGroup,
    destroy: byGroup,
    readAddableUsers: byGroup,
    addMembers: byGroup,
    removeMembers: byGroup,
    createRoom: byGroup,
    updateRoom: byGroup,
    destroyRoom: byGroup,
    addRoomMembers: byGroup,
    removeRoomMembers: byGroup,
}

const owned = () => Promise.resolve(true)

export const taken = implementChatSpaces(ownerContract.chatSpace, {
    purpose: 'COMMITTEE',
    ownershipCheck: () => true,
    ruleData,
})

export const refused = [
    implementChatSpaces(ownerContract.chatSpace, {
        purpose: 'COMMITTEE',
        ownershipCheck: () => true,
        // @ts-expect-error A rule that needs data is given none.
        ruleData: { ...ruleData, addMembers: {} },
    }),
    implementChatSpaces(ownerContract.chatSpace, {
        purpose: 'COMMITTEE',
        ownershipCheck: () => true,
        // @ts-expect-error The rule's data of another shape.
        ruleData: { ...ruleData, createRoom: { authorizerData: () => ({ groupId: 'harcom' }) } },
    }),
    // @ts-expect-error The implementation of another sub-contract.
    implementChatSpaces(ownerContract.visibility, { purpose: 'COMMITTEE', ownershipCheck: () => true, ruleData }),
    // @ts-expect-error The implementation of the space given as the name's.
    implementChatSpaceName(ownerContract.chatSpace, { ownsSpace: owned, ruleData: {} }),
    implementChatSpaceName(ownerContract.chatSpaceName, {
        ownsSpace: owned,
        // @ts-expect-error A rule that needs no data is given data.
        ruleData: { authorizerData: () => ({ adminUserIds: [] }) },
    }),
]

export const frontend = [
    implementChatSpaceSubmitters(committeeCapabilities.chatSpace),
    // @ts-expect-error The capabilities of another sub-contract's implementation.
    implementChatSpaceSubmitters(newsCapabilities.visibility),
    // @ts-expect-error The name's capabilities are not the space's.
    implementChatSpaceSubmitters(manualChatSpaceCapabilities.chatSpaceName),
    implementChatSpaceSubmitters({
        ...committeeCapabilities.chatSpace,
        // @ts-expect-error Two entries of the very same schemas, each given the other's capability.
        addMembers: committeeCapabilities.chatSpace.removeMembers,
        // @ts-expect-error The other half of the swap.
        removeMembers: committeeCapabilities.chatSpace.addMembers,
    }),
    implementChatSpaceSubmitters(
        // @ts-expect-error A capability of the manual spaces among the committee's.
        { ...committeeCapabilities.chatSpace, createRoom: manualChatSpaceCapabilities.chatSpace.createRoom },
    ),
    implementChatSpaceNameSubmitters(manualChatSpaceCapabilities.chatSpaceName),
    // @ts-expect-error The space's capabilities are not the name's.
    implementChatSpaceNameSubmitters(manualChatSpaceCapabilities.chatSpace),
    implementSpaceAdmin({ capabilities: committeeCapabilities.chatSpace }),
    // @ts-expect-error The capabilities of another sub-contract's implementation.
    implementSpaceAdmin({ capabilities: newsCapabilities.visibility }),
]

const space = { id: 1, name: 'Spillkveld' }
const committee = { groupId: 1 }
const admins = { adminUserIds: [1] }
const ofCommittee = {
    addMembers: committee,
    removeMembers: committee,
    createRoom: committee,
    updateRoom: committee,
    destroyRoom: committee,
    addRoomMembers: committee,
    removeRoomMembers: committee,
}
const ofAdmins = {
    addMembers: admins,
    removeMembers: admins,
    createRoom: admins,
    updateRoom: admins,
    destroyRoom: admins,
    addRoomMembers: admins,
    removeRoomMembers: admins,
}
const committeeSubmitters = Form.boundSubmitters(
    committeeSpaceAdminSubmitters,
    { implementationParams: committee, authorizerData: ofCommittee },
)
const manualSubmitters = Form.boundSubmitters(manualSpaceAdminSubmitters, { authorizerData: ofAdmins })
const shown = { space, rooms: [], members: [] }

export const bound = [
    // @ts-expect-error The committee's implementation params are left out.
    Form.boundSubmitters(committeeSpaceAdminSubmitters, { authorizerData: ofCommittee }),
    Form.boundSubmitters(committeeSpaceAdminSubmitters, {
        implementationParams: committee,
        // @ts-expect-error A rule's data is left out.
        authorizerData: { ...ofCommittee, createRoom: undefined },
    }),
    // @ts-expect-error The manual spaces' rules are given a group, not the admins.
    Form.boundSubmitters(manualSpaceAdminSubmitters, { authorizerData: ofCommittee }),
    // @ts-expect-error The name's rule needs no data.
    Form.boundSubmitters(manualSpaceNameSubmitters, { authorizerData: { update: admins } }),
]

export const placed = <>
    <CommitteeSpaceAdmin
        submitters={committeeSubmitters}
        space={space}
        rooms={[]}
        members={[]}
        implementationParams={committee}
        authorizerData={committee}
    />
    {/* @ts-expect-error The reader's implementation params are left out. */}
    <CommitteeSpaceAdmin submitters={committeeSubmitters} {...shown} authorizerData={committee} />
    {/* @ts-expect-error The reader's rule data is left out. */}
    <CommitteeSpaceAdmin submitters={committeeSubmitters} {...shown} implementationParams={committee} />
    <CommitteeSpaceAdmin
        // @ts-expect-error The manual spaces' submitters given to the committee's.
        submitters={manualSubmitters}
        space={space}
        rooms={[]}
        members={[]}
        implementationParams={committee}
        authorizerData={committee}
    />
    <ManualSpaceAdmin submitters={manualSubmitters} space={space} rooms={[]} members={[]} authorizerData={admins} />
    {/* @ts-expect-error The manual spaces' rules are given the admins, not a group. */}
    <ManualSpaceAdmin submitters={manualSubmitters} space={space} rooms={[]} members={[]} authorizerData={{ groupId: 1 }} />
    <SpaceName submitters={Form.boundSubmitters(manualSpaceNameSubmitters, {})} space={space} />
    {/* @ts-expect-error The space's submitters are not the name's. */}
    <SpaceName submitters={manualSubmitters} space={space} />
</>
