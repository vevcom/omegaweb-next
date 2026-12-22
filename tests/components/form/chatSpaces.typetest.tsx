import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { AddMembersPopUp, SpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
import SpaceRooms from '@/components/Chat/SpaceAdmin/SpaceRooms'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { manualChatSpaceClientCapabilities } from '@/capabilities/manualChat/clientCapabilities'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { Require } from '@/auth/authorizer/Require'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { implementChatSpaceName, implementChatSpaces } from '@/services/chat/spaces/implement'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { makeAction } from '@/services/serverAction'
import { defineSubOperation } from '@/services/serviceOperation'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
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

// The forms, given an owner's capabilities bound.

const space = { id: 1, name: 'Spillkveld' }
const shown = { space, rooms: [], members: [] }
const committee = { groupId: 1 }
const admins = { adminUserIds: [1] }
const ofCommittee = {
    read: committee,
    readMembers: committee,
    readRooms: committee,
    destroy: committee,
    readAddableUsers: committee,
    addMembers: committee,
    removeMembers: committee,
    createRoom: committee,
    updateRoom: committee,
    destroyRoom: committee,
    addRoomMembers: committee,
    removeRoomMembers: committee,
}
// The manual spaces' destroy is the permission's alone, so its rule takes no data.
const ofAdmins = {
    read: admins,
    readMembers: admins,
    readRooms: admins,
    readAddableUsers: admins,
    addMembers: admins,
    removeMembers: admins,
    createRoom: admins,
    updateRoom: admins,
    destroyRoom: admins,
    addRoomMembers: admins,
    removeRoomMembers: admins,
}
const committeeSpace = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'chatSpace'), {
    implementationParams: committee,
    authorizerData: ofCommittee,
})
const manualSpace = ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
    authorizerData: ofAdmins,
})
const added = { spaceId: 1, buttonText: 'Legg til', whoCanBeAdded: '' }

export const bindings = [
    ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'chatSpace'), {
        implementationParams: committee,
        // @ts-expect-error A rule's data is left out.
        authorizerData: { ...ofCommittee, createRoom: undefined },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
        // @ts-expect-error The entries no form calls are given their rules' data too.
        authorizerData: { ...ofAdmins, read: undefined, readMembers: undefined, readRooms: undefined },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
        // @ts-expect-error The manual spaces' authorizers are given the admins, not a group.
        authorizerData: ofCommittee,
    }),
    ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpaceName'), {
        // @ts-expect-error The name's authorizer needs no data.
        authorizerData: { update: admins },
    }),
    ClientCapabilities.bind(
        ClientCapabilities.from({
            ...committeeCapabilities.chatSpace,
            createRoom: manualChatSpaceCapabilities.chatSpace.createRoom,
        }),
        // @ts-expect-error A capability of the manual spaces among the committee's, its rule given the committee's data.
        { implementationParams: committee, authorizerData: ofCommittee },
    ),
]

const withoutReader = defineCapabilities(ownerContract, {
    chatSpace: {
        addMembers: makeAction(taken.addMembers),
        removeMembers: makeAction(taken.removeMembers),
        createRoom: makeAction(taken.createRoom),
        updateRoom: makeAction(taken.updateRoom),
        destroyRoom: makeAction(taken.destroyRoom),
        addRoomMembers: makeAction(taken.addRoomMembers),
        removeRoomMembers: makeAction(taken.removeRoomMembers),
    },
})
const withoutReaderBound = ClientCapabilities.bind(ClientCapabilities.from(withoutReader.chatSpace), {
    implementationParams: committee,
    authorizerData: ofCommittee,
})
const swapped = ClientCapabilities.bind(ClientCapabilities.from({
    ...committeeCapabilities.chatSpace,
    addMembers: committeeCapabilities.chatSpace.removeMembers,
    removeMembers: committeeCapabilities.chatSpace.addMembers,
}), { implementationParams: committee, authorizerData: ofCommittee })

const levels = { visibility: EMPTY_VISIBILITY }

const lookalikeNameContract = defineSubContract('lookalikeChatSpaceName', {
    update: { params: chatSpaceNameContract.update.params, data: chatSpaceNameContract.update.data },
})
const lookalikeNameOwner = defineContract('lookalikeChatSpaceNameOwner', {
    chatSpaceName: lookalikeNameContract.implement({ authorizers: { update: permission } }),
})
const lookalikeNameUpdate = defineSubOperation(lookalikeNameContract.update, { operation: () => undefined })
const lookalikeNameCapabilities = defineCapabilities(lookalikeNameOwner, {
    chatSpaceName: {
        update: makeAction(lookalikeNameUpdate.implement(lookalikeNameOwner.chatSpaceName.update, {
            ownershipCheck: () => true,
        })),
    },
})

const manualSpaceName = ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpaceName')
const lookalikeSpaceName = ClientCapabilities.under(ClientCapabilities.from(lookalikeNameCapabilities), 'chatSpaceName')

export const placed = <>
    <SpaceAdmin capabilities={committeeSpace} {...shown} />
    {/* The manual spaces give their reads no action, and no component calls them. */}
    <SpaceAdmin capabilities={manualSpace} {...shown} />
    <AddMembersPopUp capabilities={committeeSpace} {...added} />
    <SpaceName capabilities={manualSpaceName} space={space} />
    {/* A component deeper down names fewer entries, so it takes an owner with no action for the others. */}
    <SpaceRooms capabilities={withoutReaderBound} spaceId={1} rooms={[]} spaceMembers={[]} />
</>

export const refusedProps = <>
    {/* @ts-expect-error The committee's capabilities unbound. */}
    <SpaceAdmin capabilities={ClientCapabilities.under(committeeClientCapabilities, 'chatSpace')} {...shown} />
    {/* @ts-expect-error The capabilities as the service gives them, which ClientCapabilities.from did not make. */}
    <SpaceName capabilities={manualChatSpaceCapabilities.chatSpaceName} space={space} />
    <SpaceAdmin
        // @ts-expect-error The committee's implementation params are left out.
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'chatSpace'), {
            authorizerData: ofCommittee,
        })}
        {...shown}
    />
    {/* @ts-expect-error An owner given no action for the read of those who can be added, which the space's admin calls. */}
    <SpaceAdmin capabilities={withoutReaderBound} {...shown} />
    {/* @ts-expect-error The same at the pop-up that reads them. */}
    <AddMembersPopUp capabilities={withoutReaderBound} {...added} />
    {/* @ts-expect-error Two entries of the very same schemas, each given the other's capability. */}
    <SpaceAdmin capabilities={swapped} {...shown} />
    <SpaceAdmin
        // @ts-expect-error The capabilities of another sub-contract's implementation, whose entries are others.
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'visibility'), {
            implementationParams: { id: 1 },
            authorizerData: { readDoubleLevelMatrix: levels, updateRegularLevel: levels, updateAdminLevel: levels },
        })}
        {...shown}
    />
    {/* @ts-expect-error The name's capabilities are not the space's. */}
    <SpaceAdmin capabilities={manualSpaceName} {...shown} />
    {/* @ts-expect-error The space's capabilities are not the name's. */}
    <SpaceName capabilities={manualSpace} space={space} />
    {/* @ts-expect-error The capabilities of another sub-contract's implementation, though its entry is the same. */}
    <SpaceName capabilities={lookalikeSpaceName} space={space} />
</>
