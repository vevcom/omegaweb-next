import { AdminLevelSubSubmitter, RegularLevelSubSubmitter } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityComponents } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { visibilitySchemas } from '@/services/visibility/schemas'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { implementDoubleLevelVisibilityOperations } from '@/services/visibility/implement'
import { z } from 'zod'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { visibilityIncluder } from '@/services/visibility/implement'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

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
    return { regularLevel: visibility, adminLevel: visibility }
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
    // @ts-expect-error Every entry is given its rule.
    authorizers: { readDoubleLevelMatrix: regularLevel, updateRegularLevel: adminLevel },
})

// The operations, from the owner's group, with the rules' data read once by the factory.

const ownerOperations = {
    visibility: implementDoubleLevelVisibilityOperations(ownerContract.visibility, { readDoubleLevel }),
    standingAlone: implementDoubleLevelVisibilityOperations(standingAlone, { readDoubleLevel }),
}

const userIdRules = doubleLevelVisibilityContract.implement({
    implementationParams: ownerId,
    authorizers: { readDoubleLevelMatrix: ownedByUser, updateRegularLevel: ownedByUser, updateAdminLevel: ownedByUser },
})
// @ts-expect-error A rule that needs more than the matrix, which the factory cannot give.
implementDoubleLevelVisibilityOperations(userIdRules, { readDoubleLevel })

const lookalikeContract = defineSubContract('lookalikeDoubleLevelVisibility', {
    readDoubleLevelMatrix: {},
    updateRegularLevel: { params: visibilitySchemas.params.update, data: visibilitySchemas.data.update },
    updateAdminLevel: { params: visibilitySchemas.params.update, data: visibilitySchemas.data.update },
    destroy: { params: visibilitySchemas.params.destroy },
})
const lookalike = lookalikeContract.implement({
    implementationParams: ownerId,
    authorizers: {
        readDoubleLevelMatrix: regularLevel,
        updateRegularLevel: adminLevel,
        updateAdminLevel: adminLevel,
        destroy: adminLevel,
    },
})
// @ts-expect-error The implementation of another sub-contract, though the entries it calls are the same.
implementDoubleLevelVisibilityOperations(lookalike, { readDoubleLevel })

const visibilityUpdate = { params: visibilitySchemas.params.update, data: visibilitySchemas.data.update }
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
    // @ts-expect-error Another owner's actions, though its group has the same rules and params as this owner's.
    visibility: { updateRegularLevel: regularAction, updateAdminLevel: adminAction },
})

const regularLevelUpdate = defineSubOperation(doubleLevelVisibilityContract.updateRegularLevel, {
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

// The owner makes a submitter of each level from the visibility's sub-submitters, with the capability of its entry.

export const OwnerRegularSubmitter = RegularLevelSubSubmitter.implement(ownerCapabilities.visibility.updateRegularLevel)
export const OwnerAdminSubmitter = AdminLevelSubSubmitter.implement(ownerCapabilities.visibility.updateAdminLevel)
export const StandingAloneRegularSubmitter = RegularLevelSubSubmitter.implement(standingAloneCapabilities.updateRegularLevel)

const doubleLevelVisibility: DoubleLevelVisibilityMatrix = { regularLevel: emptyMatrix, adminLevel: emptyMatrix }
const ruleData = { visibility: doubleLevelVisibility }

export const takenBySubmitters = <>
    <OwnerRegularSubmitter implementationParams={{ ownerId: 1 }} authorizerData={ruleData}>
        <OwnerAdminSubmitter implementationParams={{ ownerId: 1 }} authorizerData={ruleData} />
    </OwnerRegularSubmitter>
    <StandingAloneRegularSubmitter implementationParams={{ ownerId: 1 }} authorizerData={ruleData} />
</>

export const refusedBySubmitters = <>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <OwnerRegularSubmitter authorizerData={ruleData} />
    {/* @ts-expect-error The owner's implementation params are its own. */}
    <OwnerRegularSubmitter implementationParams={{ id: 1 }} authorizerData={ruleData} />
    {/* @ts-expect-error The owner's rules need the matrix. */}
    <OwnerRegularSubmitter implementationParams={{ ownerId: 1 }} />
    {/* @ts-expect-error The sub-contract's params are given to the sub-submitter. */}
    <OwnerRegularSubmitter implementationParams={{ ownerId: 1 }} authorizerData={ruleData} params={{ visibilityId: 1 }} />
</>

const lookalikeOperations = {
    updateRegularLevel: defineSubOperation(lookalikeContract.updateRegularLevel, { operation: () => undefined }),
}
const lookalikeCapabilities = defineCapabilities(lookalike, {
    updateRegularLevel: makeAction(lookalikeOperations.updateRegularLevel.implement(lookalike.updateRegularLevel, {
        authorizerData: () => ({ visibility: doubleLevelVisibility }),
        ownershipCheck: () => true,
    })),
})
const plainCapabilities = defineCapabilities(plainGroup, {
    updateRegularLevel: makeAction(defineOperation(plainGroup.updateRegularLevel, {
        authorizerData: () => ({ visibility: doubleLevelVisibility }),
        operation: () => undefined,
    })),
})

// @ts-expect-error The admin level's capability, though its schemas are the regular level's.
export const AdminForRegularSubmitter = RegularLevelSubSubmitter.implement(ownerCapabilities.visibility.updateAdminLevel)
// @ts-expect-error The capability of another sub-contract's implementation, though its entries are the same.
export const LookalikeRegularSubmitter = RegularLevelSubSubmitter.implement(lookalikeCapabilities.updateRegularLevel)
// @ts-expect-error The capability of a plain contract with the same keys and schemas.
export const PlainRegularSubmitter = RegularLevelSubSubmitter.implement(plainCapabilities.updateRegularLevel)

const otherSubContract = defineSubContract('otherVisibility', {
    updateRegularLevel: { params: visibilitySchemas.params.update, data: visibilitySchemas.data.update },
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

// The factory of the visibility's UI, given the capabilities of the owner's whole implementation, implements
// each level's sub-submitter itself, and its Forms takes the implementation params once.

const wording = {
    regular: { verb: 'kan se eieren', defaultMembershipRequirements: regularDefaultMembershipRequirements },
    admin: { verb: 'kan administrere eieren', defaultMembershipRequirements: adminDefaultMembershipRequirements },
}
const ownerVisibility = implementDoubleLevelVisibilityComponents({ capabilities: ownerCapabilities.visibility, ...wording })
const standingAloneVisibility = implementDoubleLevelVisibilityComponents({
    capabilities: standingAloneCapabilities,
    ...wording,
})
const visibilityIds = { regular: 1, admin: 2 }

export const takenByFactoryForms = <>
    <ownerVisibility.Forms
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
        implementationParams={{ ownerId: 1 }}
    />
    <standingAloneVisibility.Forms
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
        implementationParams={{ ownerId: 1 }}
    />
    <ownerVisibility.Description doubleLevelVisibility={doubleLevelVisibility} />
</>

export const refusedByFactoryForms = <>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <ownerVisibility.Forms doubleLevelVisibility={doubleLevelVisibility} visibilityIds={visibilityIds} />
    <ownerVisibility.Forms
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
        // @ts-expect-error The owner's implementation params are its own.
        implementationParams={{ id: 1 }}
    />
    <ownerVisibility.Forms
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
        // @ts-expect-error The owner's implementation params are an object, not its id alone.
        implementationParams={1}
    />
    <ownerVisibility.Forms
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
        implementationParams={{ ownerId: 1 }}
        // @ts-expect-error The params of the form of before, which the factory's form does not take.
        params={{ ownerId: 1 }}
    />
</>

implementDoubleLevelVisibilityComponents({
    // @ts-expect-error The capabilities of another sub-contract's implementation, though its entries are the same.
    capabilities: lookalikeCapabilities,
    ...wording,
})

implementDoubleLevelVisibilityComponents({
    // @ts-expect-error The capabilities of a plain contract with the same keys and schemas.
    capabilities: plainCapabilities,
    ...wording,
})

implementDoubleLevelVisibilityComponents({
    // @ts-expect-error A group that lacks an entry of the sub-contract.
    capabilities: {
        updateRegularLevel: ownerCapabilities.visibility.updateRegularLevel,
        updateAdminLevel: ownerCapabilities.visibility.updateAdminLevel,
    },
    ...wording,
})

const adminAtRegularKey = {
    ...ownerCapabilities.visibility,
    updateRegularLevel: ownerCapabilities.visibility.updateAdminLevel,
}
// @ts-expect-error The admin level's capability at the regular level's key.
implementDoubleLevelVisibilityComponents({ capabilities: adminAtRegularKey, ...wording })

const withoutAdminAction = defineCapabilities(ownerContract, { visibility: { updateRegularLevel: regularAction } })
implementDoubleLevelVisibilityComponents({
    // @ts-expect-error An implementation the UI cannot submit one of its levels with, which it does not leave out.
    capabilities: withoutAdminAction.visibility,
    ...wording,
})
