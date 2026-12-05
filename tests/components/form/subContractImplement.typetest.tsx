import { implementDoubleLevelVisibilitySubmitters } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityUI, implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { implementVisibilitySubmitters } from '@/components/Visibility/VisibilityForm'
import { Form } from '@/components/Form/Declared/Form'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { visibilitySchemas } from '@/services/visibility/schemas'
import { doubleLevelVisibilityContract, visibilityContract } from '@/services/visibility/contract'
import { implementDoubleLevelVisibilityOperations, implementVisibilityOperations } from '@/services/visibility/implement'
import { z } from 'zod'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { visibilityIncluder } from '@/services/visibility/implement'
import type { DoubleLevelVisibilityMatrix, UpdateVisibilityAction } from '@/services/visibility/types'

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

const doubleLevelVisibility: DoubleLevelVisibilityMatrix = { regularLevel: emptyMatrix, adminLevel: emptyMatrix }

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

// A single visibility: its submitters and its UI, bound to wording alone.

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
const singleSubmitters = implementVisibilitySubmitters(singleCapabilities.visibility)
const singleVisibility = implementVisibilityUI(wording.admin)
const singleBound = Form.boundSubmitters(singleSubmitters, {
    implementationParams: { ownerId: 1 },
    authorizerData: { update: { visibility: emptyMatrix } },
})

export const takenBySingleForm = <singleVisibility.Form
    submitters={singleBound}
    visibility={emptyMatrix}
    visibilityId={1}
>
    <h3>Eiere</h3>
</singleVisibility.Form>

// The visibility's submitters, implemented at once from the capabilities of the owner's whole implementation, in
// their shape, and its UI, bound to wording alone, whose components are given them bound with the owner's values.

const ruleData = { visibility: doubleLevelVisibility }
const levelsRuleData = { updateRegularLevel: ruleData, updateAdminLevel: ruleData }
const ownerVisibility = implementDoubleLevelVisibilityUI(wording)
const ownerSubmitters = implementDoubleLevelVisibilitySubmitters(ownerCapabilities.visibility)
const standingAloneSubmitters = implementDoubleLevelVisibilitySubmitters(standingAloneCapabilities)
const visibilityIds = { regular: 1, admin: 2 }
const bound = Form.boundSubmitters(ownerSubmitters, { implementationParams: { ownerId: 1 }, authorizerData: levelsRuleData })

export const takenByFactoryForms = <>
    <ownerVisibility.Forms
        submitters={bound}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        submitters={Form.boundSubmitters(standingAloneSubmitters, {
            implementationParams: { ownerId: 1 },
            authorizerData: levelsRuleData,
        })}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Allowed submitters={bound} fallback="nei">knapp</ownerVisibility.Allowed>
    <ownerVisibility.Description doubleLevelVisibility={doubleLevelVisibility} />
    <Form.Form
        submitter={Form.under(bound, 'updateRegularLevel')}
        params={{ visibilityId: 1 }}
        props={{ wording: { ...wording.regular, heading: ownerVisibility.regular.heading } }}
    />
</>

export const refusedByFactoryForms = <>
    <ownerVisibility.Forms
        // @ts-expect-error The submitters are given bound, with the owner's values.
        submitters={ownerSubmitters}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        // @ts-expect-error A level of them where both are asked for.
        submitters={Form.under(bound, 'updateRegularLevel')}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        // @ts-expect-error The submitters of a single visibility.
        submitters={singleBound}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        submitters={bound}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
        // @ts-expect-error The owner's implementation params are bound with the submitters, not given again.
        implementationParams={{ ownerId: 1 }}
    />
    {/* @ts-expect-error The submitters are required of the gate too. */}
    <ownerVisibility.Allowed fallback="nei">knapp</ownerVisibility.Allowed>
    {/* @ts-expect-error A level's form takes its wording. */}
    <Form.Form submitter={Form.under(bound, 'updateRegularLevel')} params={{ visibilityId: 1 }} />
</>

export const refusedByBinding = <>
    <ownerVisibility.Forms
        // @ts-expect-error The owner's implementation params cannot be left out.
        submitters={Form.boundSubmitters(ownerSubmitters, { authorizerData: levelsRuleData })}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        submitters={Form.boundSubmitters(ownerSubmitters, {
            // @ts-expect-error The owner's implementation params are its own.
            implementationParams: { id: 1 },
            authorizerData: levelsRuleData,
        })}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        submitters={Form.boundSubmitters(ownerSubmitters, {
            implementationParams: { ownerId: 1 },
            // @ts-expect-error Each level's rule needs the matrix.
            authorizerData: { updateRegularLevel: ruleData },
        })}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
    <ownerVisibility.Forms
        submitters={Form.boundSubmitters(ownerSubmitters, {
            implementationParams: { ownerId: 1 },
            // @ts-expect-error The matrix of one level where the rule takes both.
            authorizerData: { updateRegularLevel: { visibility: emptyMatrix }, updateAdminLevel: ruleData },
        })}
        doubleLevelVisibility={doubleLevelVisibility}
        visibilityIds={visibilityIds}
    />
</>

// @ts-expect-error The capabilities of another sub-contract's implementation, though its entries are the same.
implementDoubleLevelVisibilitySubmitters(lookalikeCapabilities)

// @ts-expect-error The capabilities of a plain contract with the same keys and schemas.
implementDoubleLevelVisibilitySubmitters(plainCapabilities)

// @ts-expect-error A group that lacks an entry of the sub-contract.
implementDoubleLevelVisibilitySubmitters({
    updateRegularLevel: ownerCapabilities.visibility.updateRegularLevel,
    updateAdminLevel: ownerCapabilities.visibility.updateAdminLevel,
})

const adminAtRegularKey = {
    ...ownerCapabilities.visibility,
    updateRegularLevel: ownerCapabilities.visibility.updateAdminLevel,
}
// @ts-expect-error The admin level's capability at the regular level's key.
implementDoubleLevelVisibilitySubmitters(adminAtRegularKey)

const withoutAdminAction = defineCapabilities(ownerContract, { visibility: { updateRegularLevel: regularAction } })
// @ts-expect-error An implementation the UI cannot submit one of its levels with, which it does not leave out.
implementDoubleLevelVisibilitySubmitters(withoutAdminAction.visibility)

// @ts-expect-error The UI is bound to wording alone, and takes no capabilities.
implementDoubleLevelVisibilityUI({ capabilities: ownerCapabilities.visibility, ...wording })

// The form of before is given its owner's action, and no submitters.
declare function updateOfOwner(ownerId: number): UpdateVisibilityAction
const beforeVisibility = implementVisibilityUI({
    ...wording.admin,
    update: (params: { ownerId: number }) => updateOfOwner(params.ownerId),
})
export const takenByFormOfBefore = <beforeVisibility.Form visibility={emptyMatrix} visibilityId={1}
    params={{ ownerId: 1 }}
/>
export const refusedByFormOfBefore = <beforeVisibility.Form
    // @ts-expect-error The form of before takes no submitters.
    submitters={singleBound}
    visibility={emptyMatrix}
    visibilityId={1}
    params={{ ownerId: 1 }}
/>

// A single visibility's form is given its own submitters alone.
export const refusedBySingleForm = <>
    {/* @ts-expect-error The submitters of a double level visibility. */}
    <singleVisibility.Form submitters={bound} visibility={emptyMatrix} visibilityId={1} />
    <singleVisibility.Form
        submitters={singleBound}
        visibility={emptyMatrix}
        visibilityId={1}
        // @ts-expect-error The form of before's params, which the form given submitters does not take.
        params={{ ownerId: 1 }}
    />
</>
