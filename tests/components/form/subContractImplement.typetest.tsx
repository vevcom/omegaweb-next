import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import CreateNotificationForm from '@/components/Notifications/CreateNotificationForm'
import { UpdateRegularLevelSubmitter } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityUI, implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { Form } from '@/components/Form/Form'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { eventNotificationClientCapabilities } from '@/capabilities/events/notifications/clientCapabilities'
import { manualNotificationChannelClientCapabilities } from '@/capabilities/notifications/channels/manual/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { doubleLevelVisibilityContract, visibilityContract } from '@/services/visibility/contract'
import { implementDoubleLevelVisibilityOperations, implementVisibilityOperations } from '@/services/visibility/implement'
import { z } from 'zod'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { visibilityIncluder } from '@/services/visibility/implement'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { EventAccess } from '@/services/events/types'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const ownerId = z.object({ ownerId: z.number() })
const adminLevel = Require.permission('NEWS_ADMIN').or().levelOfDoubleVisibility({ level: 'ADMIN' })
const regularLevel = Require.permission('NEWS_ADMIN').or().levelOfDoubleVisibility({ level: 'REGULAR' })
const permitted = Require.permission('NEWS_ADMIN')
const ownedByUser = Require.userId()
const emptyMatrix = { requirements: [] }
const readDoubleLevel = async ({ prisma, implementationParams, include }: {
    prisma: PrismaPossibleTransaction<false>,
    implementationParams: { ownerId: number },
    include: typeof visibilityIncluder,
}) => {
    const visibility = await prisma.visibility.findUniqueOrThrow({ where: { id: implementationParams.ownerId }, include })
    return { visibilityRegular: visibility, visibilityAdmin: visibility }
}

// A whole sub-contract implemented, standing alone and on a key of an owner's contract.

const standingAlone = doubleLevelVisibilityContract.implement({
    implementationParams: ownerId,
    authorizers: { readDoubleLevelMatrix: regularLevel, updateRegularLevel: adminLevel, updateAdminLevel: permitted },
})

const ownerContract = defineContract('owner', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: ownerId,
        authorizers: { readDoubleLevelMatrix: regularLevel, updateRegularLevel: adminLevel, updateAdminLevel: adminLevel },
    }),
    destroy: { params: ownerId, authorizer: permitted },
})

doubleLevelVisibilityContract.implement({
    implementationParams: ownerId,
    // @ts-expect-error Every entry is given its authorizer.
    authorizers: { readDoubleLevelMatrix: regularLevel, updateRegularLevel: adminLevel },
})

// The operations, from the owner's group, with the authorizers' data read once by the factory.

const ownerOperations = {
    visibility: implementDoubleLevelVisibilityOperations(ownerContract.visibility, { readDoubleLevel }),
    standingAlone: implementDoubleLevelVisibilityOperations(standingAlone, { readDoubleLevel }),
}

const userIdAuthorizers = doubleLevelVisibilityContract.implement({
    implementationParams: ownerId,
    authorizers: { readDoubleLevelMatrix: ownedByUser, updateRegularLevel: ownedByUser, updateAdminLevel: ownedByUser },
})
// @ts-expect-error An authorizer that needs more than the matrix, which the factory cannot give.
implementDoubleLevelVisibilityOperations(userIdAuthorizers, { readDoubleLevel })

const lookalikeContract = defineSubContract('lookalikeDoubleLevelVisibility', {
    readDoubleLevelMatrix: {},
    updateRegularLevel: { params: visibilityContract.update.params, data: visibilityContract.update.data },
    updateAdminLevel: { params: visibilityContract.update.params, data: visibilityContract.update.data },
})
const lookalike = lookalikeContract.implement({
    implementationParams: ownerId,
    authorizers: { readDoubleLevelMatrix: regularLevel, updateRegularLevel: adminLevel, updateAdminLevel: adminLevel },
})
// @ts-expect-error The implementation of another sub-contract, though the entries it calls are the same.
implementDoubleLevelVisibilityOperations(lookalike, { readDoubleLevel })

const visibilityUpdate = { params: visibilityContract.update.params, data: visibilityContract.update.data }
const plainGroup = defineContract('plainGroup', {
    readDoubleLevelMatrix: { params: ownerId, authorizer: regularLevel },
    updateRegularLevel: { ...visibilityUpdate, authorizer: adminLevel },
    updateAdminLevel: { ...visibilityUpdate, authorizer: adminLevel },
})
// @ts-expect-error A plain contract with the same keys and schemas.
implementDoubleLevelVisibilityOperations(plainGroup, { readDoubleLevel })

// The capabilities, nested on the owner's key as the contract is.

const regularAction = makeAction(ownerOperations.visibility.updateRegularLevel)
const adminAction = makeAction(ownerOperations.visibility.updateAdminLevel)

const ownerCapabilities = defineCapabilities(ownerContract, {
    visibility: { updateRegularLevel: regularAction, updateAdminLevel: adminAction },
})
const ownerClientCapabilities = ClientCapabilities.from(ownerCapabilities)

defineCapabilities(ownerContract, {
    // @ts-expect-error The action of the regular level is not the admin level's.
    visibility: { updateRegularLevel: regularAction, updateAdminLevel: regularAction },
})

defineCapabilities(ownerContract, {
    // @ts-expect-error The group has no such entry.
    visibility: { updateOwner: regularAction },
})

const standingAloneCapabilities = defineCapabilities(standingAlone, {
    updateRegularLevel: makeAction(ownerOperations.standingAlone.updateRegularLevel),
    updateAdminLevel: makeAction(ownerOperations.standingAlone.updateAdminLevel),
})
const standingAloneClientCapabilities = ClientCapabilities.from(standingAloneCapabilities)

defineCapabilities(standingAlone, {
    // @ts-expect-error The action of another owner's group, though the two take the same.
    updateRegularLevel: regularAction,
})

const alikeOwnerContract = defineContract('alikeOwner', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: ownerId,
        authorizers: { readDoubleLevelMatrix: regularLevel, updateRegularLevel: adminLevel, updateAdminLevel: adminLevel },
    }),
    archive: { params: ownerId, authorizer: permitted },
})
defineCapabilities(alikeOwnerContract, {
    // @ts-expect-error Another owner's actions, though its group has the same authorizers and params as this owner's.
    visibility: { updateRegularLevel: regularAction, updateAdminLevel: adminAction },
})

const regularLevelUpdate = defineSubOperation(doubleLevelVisibilityContract.updateRegularLevel, {
    read: false,
    operation: () => undefined,
})
const singleEntryOwner = defineContract('singleEntryOwner', {
    updateRegularLevel: doubleLevelVisibilityContract.updateRegularLevel.implement({
        implementationParams: ownerId,
        authorizer: adminLevel,
    }),
    destroy: { params: ownerId, authorizer: permitted },
})
const alikeSingleEntryOwner = defineContract('alikeSingleEntryOwner', {
    updateRegularLevel: doubleLevelVisibilityContract.updateRegularLevel.implement({
        implementationParams: ownerId,
        authorizer: adminLevel,
    }),
    archive: { params: ownerId, authorizer: permitted },
})
const singleEntryAction = makeAction(regularLevelUpdate.implement(singleEntryOwner.updateRegularLevel, {
    authorizerData: () => ({ visibility: { regularLevel: emptyMatrix, adminLevel: emptyMatrix } }),
    ownershipCheck: () => true,
}))
defineCapabilities(singleEntryOwner, { updateRegularLevel: singleEntryAction })
defineCapabilities(alikeSingleEntryOwner, {
    // @ts-expect-error Another owner's action of a single implemented entry, though the two entries are alike.
    updateRegularLevel: singleEntryAction,
})

const doubleLevelVisibility: DoubleLevelVisibilityMatrix = { regularLevel: emptyMatrix, adminLevel: emptyMatrix }

const lookalikeOperations = {
    updateRegularLevel: defineSubOperation(lookalikeContract.updateRegularLevel, {
        read: false,
        operation: () => undefined,
    }),
    updateAdminLevel: defineSubOperation(lookalikeContract.updateAdminLevel, { read: false, operation: () => undefined }),
}
const lookalikeCapabilities = defineCapabilities(lookalike, {
    updateRegularLevel: makeAction(lookalikeOperations.updateRegularLevel.implement(lookalike.updateRegularLevel, {
        authorizerData: () => ({ visibility: doubleLevelVisibility }),
        ownershipCheck: () => true,
    })),
    updateAdminLevel: makeAction(lookalikeOperations.updateAdminLevel.implement(lookalike.updateAdminLevel, {
        authorizerData: () => ({ visibility: doubleLevelVisibility }),
        ownershipCheck: () => true,
    })),
})
const lookalikeClientCapabilities = ClientCapabilities.from(lookalikeCapabilities)
const plainCapabilities = defineCapabilities(plainGroup, {
    updateRegularLevel: makeAction(defineOperation(plainGroup.updateRegularLevel, {
        read: false,
        authorizerData: () => ({ visibility: doubleLevelVisibility }),
        operation: () => undefined,
    })),
})
const plainClientCapabilities = ClientCapabilities.from(plainCapabilities)

const otherSubContract = defineSubContract('otherVisibility', {
    updateRegularLevel: { params: visibilityContract.update.params, data: visibilityContract.update.data },
})
const mixedGroup = defineContract('mixedGroup', {
    readDoubleLevelMatrix: doubleLevelVisibilityContract.readDoubleLevelMatrix.implement({
        implementationParams: ownerId,
        authorizer: regularLevel,
    }),
    updateRegularLevel: otherSubContract.updateRegularLevel.implement({
        implementationParams: ownerId,
        authorizer: adminLevel,
    }),
    updateAdminLevel: doubleLevelVisibilityContract.updateAdminLevel.implement({
        implementationParams: ownerId,
        authorizer: adminLevel,
    }),
})
// @ts-expect-error A whole implementation with an entry implemented from another sub-contract.
implementDoubleLevelVisibilityOperations(mixedGroup, { readDoubleLevel })

// A single visibility: its UI, bound to wording and to the owner's capabilities, whose form is given the owner's values.

const wording = {
    regular: { verb: 'kan se eieren', defaultMembershipRequirements: regularDefaultMembershipRequirements },
    admin: { verb: 'kan administrere eieren', defaultMembershipRequirements: adminDefaultMembershipRequirements },
}

const singleOwnerContract = defineContract('singleVisibilityOwner', {
    visibility: visibilityContract.implement({
        implementationParams: ownerId,
        authorizers: {
            readMatrix: permitted,
            update: Require.permission('NEWS_ADMIN').or().visibility({ errorMessage: 'Nei' }),
        },
    }),
})
const singleOperations = implementVisibilityOperations(singleOwnerContract.visibility, {
    readVisibility: async ({ prisma, implementationParams, include }) => await prisma.visibility.findUniqueOrThrow({
        where: { id: implementationParams.ownerId },
        include,
    }),
    emptyMeans: 'REFUSED',
})
const singleCapabilities = defineCapabilities(singleOwnerContract, {
    visibility: { update: makeAction(singleOperations.update) },
})
const singleClientCapabilities = ClientCapabilities.from(singleCapabilities)
const singleBound = ClientCapabilities.bind(ClientCapabilities.under(singleClientCapabilities, 'visibility'), {
    implementationParams: { ownerId: 1 },
    authorizerData: { update: { visibility: emptyMatrix } },
})
const singleVisibility = implementVisibilityUI({
    ...wording.admin,
    capabilities: (implementationParams: { ownerId: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(singleClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: { update: { visibility } },
        })
    ),
})
const wordingAlone = implementVisibilityUI(wording.admin)

export const takenBySingleForm = <singleVisibility.Form
    implementationParams={{ ownerId: 1 }}
    visibility={emptyMatrix}
    visibilityId={1}
>
    <h3>Eiere</h3>
</singleVisibility.Form>

// The double level's UI, bound the same way, whose components are given the owner's values and the matrix once.

const authorizerData = { visibility: doubleLevelVisibility }
const everyAuthorizerData = {
    readDoubleLevelMatrix: authorizerData,
    updateRegularLevel: authorizerData,
    updateAdminLevel: authorizerData,
}
const ownerPart = ClientCapabilities.under(ownerClientCapabilities, 'visibility')
const ownerVisibility = implementDoubleLevelVisibilityUI({
    ...wording,
    capabilities: (implementationParams: { ownerId: number }, visibility) => ClientCapabilities.bind(ownerPart, {
        implementationParams,
        authorizerData: {
            readDoubleLevelMatrix: { visibility },
            updateRegularLevel: { visibility },
            updateAdminLevel: { visibility },
        },
    }),
})
implementDoubleLevelVisibilityUI({
    ...wording,
    capabilities: (implementationParams: { ownerId: number }) => ClientCapabilities.bind(standingAloneClientCapabilities, {
        implementationParams,
        authorizerData: everyAuthorizerData,
    }),
})
const visibilityIds = { regular: 1, admin: 2 }
const bound = ClientCapabilities.bind(ownerPart, {
    implementationParams: { ownerId: 1 },
    authorizerData: everyAuthorizerData,
})

export const takenByForms = <>
    <ownerVisibility.Forms
        implementationParams={{ ownerId: 1 }}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Allowed
        implementationParams={{ ownerId: 1 }}
        doubleLevelVisibility={doubleLevelVisibility}
        fallback="nei"
    >
        knapp
    </ownerVisibility.Allowed>
    <ownerVisibility.Description doubleLevelVisibility={doubleLevelVisibility} />
    <Form.Form
        submitter={Submitter.bind(
            Submitter.setCapability(UpdateRegularLevelSubmitter, ClientCapabilities.under(bound, 'updateRegularLevel')),
            { params: { visibilityId: 1 } },
        )}
        props={{ wording: { ...wording.regular, heading: ownerVisibility.regular.heading } }}
    />
</>

export const refusedByForms = <>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <ownerVisibility.Forms doubleLevelVisibility={doubleLevelVisibility} visibilityIds={visibilityIds} />
    <ownerVisibility.Forms
        // @ts-expect-error The owner's implementation params are its own.
        implementationParams={{ id: 1 }}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        implementationParams={{ ownerId: 1 }}
        // @ts-expect-error The matrix of one level where both are asked for.
        doubleLevelVisibility={emptyMatrix}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        // @ts-expect-error The capabilities are the factory's, and not given again.
        capabilities={bound}
        implementationParams={{ ownerId: 1 }}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    {/* @ts-expect-error The implementation params are required of the gate too. */}
    <ownerVisibility.Allowed doubleLevelVisibility={doubleLevelVisibility}>knapp</ownerVisibility.Allowed>
    {/* @ts-expect-error The matrix is required of the gate too. */}
    <ownerVisibility.Allowed implementationParams={{ ownerId: 1 }}>knapp</ownerVisibility.Allowed>
    {/* @ts-expect-error A level's form takes its wording. */}
    <Form.Form
        submitter={Submitter.bind(
            Submitter.setCapability(UpdateRegularLevelSubmitter, ClientCapabilities.under(bound, 'updateRegularLevel')),
            { params: { visibilityId: 1 } },
        )}
    />
</>

// @ts-expect-error The regular level's form given the admin level's capability.
Submitter.setCapability(UpdateRegularLevelSubmitter, ClientCapabilities.under(bound, 'updateAdminLevel'))

// The capabilities the factory is given are bound whole, with the owner's values.

// @ts-expect-error Without the capabilities there is nothing for the forms of the levels to save with.
implementDoubleLevelVisibilityUI(wording)
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The capabilities are given bound, with the owner's values.
    capabilities: () => ownerPart,
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error A level of them where both are asked for.
    capabilities: () => ClientCapabilities.under(bound, 'updateRegularLevel'),
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The capabilities of a single visibility.
    capabilities: () => singleBound,
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The capabilities as the service gives them, which ClientCapabilities.from did not make.
    capabilities: () => ownerCapabilities.visibility,
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The owner's implementation params cannot be left out.
    capabilities: () => ClientCapabilities.bind(ownerPart, { authorizerData: everyAuthorizerData }),
})

ClientCapabilities.bind(ownerPart, {
    // @ts-expect-error The owner's implementation params are its own.
    implementationParams: { id: 1 },
    authorizerData: everyAuthorizerData,
})
ClientCapabilities.bind(ownerPart, {
    implementationParams: { ownerId: 1 },
    // @ts-expect-error Each level's authorizer needs the matrix.
    authorizerData: { readDoubleLevelMatrix: authorizerData, updateRegularLevel: authorizerData },
})
ClientCapabilities.bind(ownerPart, {
    implementationParams: { ownerId: 1 },
    // @ts-expect-error The matrix of one level where the authorizer takes both.
    authorizerData: { ...everyAuthorizerData, updateRegularLevel: { visibility: emptyMatrix } },
})

// The read of the matrix has no form here, and its authorizer is given the same matrix as the levels'.
ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'visibility'), {
    implementationParams: { id: 1 },
    // @ts-expect-error The entry no form calls is given its authorizer's data too.
    authorizerData: { updateRegularLevel: authorizerData, updateAdminLevel: authorizerData },
})

const adminAtRegularKey = {
    ...ownerCapabilities.visibility,
    updateRegularLevel: ownerCapabilities.visibility.updateAdminLevel,
}
const withoutAdminAction = defineCapabilities(ownerContract, { visibility: { updateRegularLevel: regularAction } })

implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The capabilities of another sub-contract's implementation, though its entries are the same.
    capabilities: () => ClientCapabilities.bind(lookalikeClientCapabilities, {
        implementationParams: { ownerId: 1 },
        authorizerData: everyAuthorizerData,
    }),
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The capabilities of a plain contract with the same keys and schemas.
    capabilities: () => ClientCapabilities.bind(plainClientCapabilities, { authorizerData: everyAuthorizerData }),
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error A group that lacks an entry of the sub-contract.
    capabilities: () => ClientCapabilities.bind(ClientCapabilities.from({
        updateRegularLevel: ownerCapabilities.visibility.updateRegularLevel,
        updateAdminLevel: ownerCapabilities.visibility.updateAdminLevel,
    }), {
        implementationParams: { ownerId: 1 },
        authorizerData: { updateRegularLevel: authorizerData, updateAdminLevel: authorizerData },
    }),
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error The admin level's capability at the regular level's key.
    capabilities: () => ClientCapabilities.bind(ClientCapabilities.from(adminAtRegularKey), {
        implementationParams: { ownerId: 1 },
        authorizerData: everyAuthorizerData,
    }),
})
implementDoubleLevelVisibilityUI({
    ...wording,
    // @ts-expect-error An implementation the UI cannot submit one of its levels with.
    capabilities: () => ClientCapabilities.bind(ClientCapabilities.from(withoutAdminAction.visibility), {
        implementationParams: { ownerId: 1 },
        authorizerData: everyAuthorizerData,
    }),
})

// A single visibility takes its own capabilities alone, and has a form only when it is given them.

// @ts-expect-error The capabilities of a double level visibility.
implementVisibilityUI({
    ...wording.admin,
    capabilities: () => bound,
})
// @ts-expect-error The capabilities unbound.
implementVisibilityUI({
    ...wording.admin,
    capabilities: () => ClientCapabilities.under(singleClientCapabilities, 'visibility'),
})

export const refusedBySingleForm = <>
    {/* @ts-expect-error A visibility bound to wording alone has no form. */}
    <wordingAlone.Form implementationParams={{ ownerId: 1 }} visibility={emptyMatrix} visibilityId={1} />
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <singleVisibility.Form visibility={emptyMatrix} visibilityId={1} />
    <singleVisibility.Form
        // @ts-expect-error The capabilities are the factory's, and not given again.
        capabilities={singleBound}
        implementationParams={{ ownerId: 1 }}
        visibility={emptyMatrix}
        visibilityId={1}
    />
</>

// The notification form, given an owner's capability of the entry, bound when the owner has something to bind.

declare const access: EventAccess
const eventNotification = ClientCapabilities.bind(
    ClientCapabilities.under(eventNotificationClientCapabilities, 'createNotification'),
    {
        implementationParams: { eventId: 1 },
        authorizerData: access,
    },
)

export const takenByNotificationForm = <>
    <CreateNotificationForm
        capability={ClientCapabilities.under(manualNotificationChannelClientCapabilities, 'createNotification')}
        channelId={1}
        audience="requirements"
    />
    <CreateNotificationForm capability={eventNotification} channelId={1} audience="requirements" />
</>

export const refusedByNotificationForm = <>
    <CreateNotificationForm
        // @ts-expect-error The event's capability unbound.
        capability={ClientCapabilities.under(eventNotificationClientCapabilities, 'createNotification')}
        channelId={1}
        audience="requirements"
    />
    <CreateNotificationForm
        // @ts-expect-error The event's capability with its authorizer's data and no implementation params.
        capability={ClientCapabilities.bind(
            ClientCapabilities.under(eventNotificationClientCapabilities, 'createNotification'),
            { authorizerData: access },
        )}
        channelId={1}
        audience="requirements"
    />
    <CreateNotificationForm
        // @ts-expect-error Another entry of the owner, a plain one.
        capability={ClientCapabilities.under(manualNotificationChannelClientCapabilities, 'update')}
        channelId={1}
        audience="requirements"
    />
    <CreateNotificationForm
        // @ts-expect-error The capability as the service gives it, which ClientCapabilities.from did not make.
        capability={manualNotificationChannelCapabilities.createNotification}
        channelId={1}
        audience="requirements"
    />
</>
