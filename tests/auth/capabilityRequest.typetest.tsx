import { serverPage, serverLayout } from '@/app/ServerPage'
import { runCapabilities, runCapability } from '@/auth/authorizer/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import useAllowed, { allowedFor } from '@/hooks/capabilities/useAllowed'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { defineGroupedNavDef } from '@/lib/navDef/groupedNavDef'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import { faStar } from '@fortawesome/free-solid-svg-icons'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const contract = defineContract('capabilityRequest', {
    update: {
        params: z.object({ id: z.number() }),
        data: z.object({ name: z.string() }),
        authorizer: Require.userId(),
    },
    readAll: {
        authorizer: Require.permission('OMEGAQUOTES_USE'),
    },
})

const capabilities = defineCapabilities(contract, {
    update: makeAction(defineOperation(contract.update, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: () => undefined,
    })),
})

const otherContract = defineContract('otherCapabilityRequest', {
    update: { params: z.object({ slug: z.string() }), authorizer: Require.userId() },
})
const otherCapabilities = defineCapabilities(otherContract, {
    update: makeAction(defineOperation(otherContract.update, {
        read: true,
        authorizerData: () => ({ userId: 1 }),
        operation: () => undefined,
    })),
})

export const taken = serverPage({
    operation: () => ({ ownerId: 1 }),
    capabilities: (data, session) => ({
        update: { capability: capabilities.update, authorizerData: { userId: data.ownerId } },
        updateOwn: {
            capability: capabilities.update,
            authorizerData: session.user ? { userId: session.user.id } : null,
        },
        readAll: { capability: capabilities.readAll },
    }),
    render: ({ allowed }) => [
        allowed.update.authorized,
        allowed.updateOwn.authorized,
        allowed.readAll.authorized,
    ],
})

export const refusedWithoutData = serverPage({
    operation: () => null,
    // @ts-expect-error A capability whose authorizer needs data, given without it.
    capabilities: () => ({
        update: { capability: capabilities.update },
    }),
    render: () => null,
})

export const refusedWrongData = serverPage({
    operation: () => null,
    // @ts-expect-error Data of another shape than the authorizer needs.
    capabilities: () => ({
        update: { capability: capabilities.update, authorizerData: { groupId: 1 } },
    }),
    render: () => null,
})

export const refusedDataForNone = serverLayout({
    operation: () => null,
    // @ts-expect-error Data for an authorizer that needs none.
    capabilities: () => ({
        readAll: { capability: capabilities.readAll, authorizerData: { userId: 1 } },
    }),
    render: ({ children }) => children,
})

export const refusedParams = serverPage({
    operation: () => null,
    // @ts-expect-error Params, which deciding the authorizer does not take.
    capabilities: () => ({
        update: { capability: capabilities.update, params: { id: 1 }, authorizerData: { userId: 1 } },
    }),
    render: () => null,
})

export const refusedNullForNone = serverPage({
    operation: () => null,
    // @ts-expect-error The data said not to be there, for an authorizer that needs none.
    capabilities: () => ({
        readAll: { capability: capabilities.readAll, authorizerData: null },
    }),
    render: () => null,
})

export const refusedImplementationParams = serverPage({
    operation: () => null,
    // @ts-expect-error Implementation params, which deciding the authorizer does not take.
    capabilities: () => ({
        update: { capability: capabilities.update, implementationParams: { id: 1 }, authorizerData: { userId: 1 } },
    }),
    render: () => null,
})

export const ranInAList = runCapabilities(Session.empty(), {
    update: { capability: capabilities.update, authorizerData: { userId: 1 } },
    // @ts-expect-error The data the authorizer needs, left out, also where a component decides a list.
    updateAgain: { capability: capabilities.update },
})

export const ranAlone = [
    runCapability(Session.empty(), { capability: capabilities.readAll }).authorized,
    runCapability(Session.empty(), { capability: capabilities.update, authorizerData: { userId: 1 } }).authorized,
    runCapability(Session.empty(), { capability: capabilities.update, authorizerData: null }).authorized,
    // @ts-expect-error The data the authorizer needs, left out.
    runCapability(Session.empty(), { capability: capabilities.update }),
    // @ts-expect-error Data of another shape than the authorizer needs.
    runCapability(Session.empty(), { capability: capabilities.update, authorizerData: { groupId: 1 } }),
    // @ts-expect-error Data for an authorizer that needs none.
    runCapability(Session.empty(), { capability: capabilities.readAll, authorizerData: { userId: 1 } }),
    // @ts-expect-error The data said not to be there, for an authorizer that needs none.
    runCapability(Session.empty(), { capability: capabilities.readAll, authorizerData: null }),
    // @ts-expect-error Params, which deciding the authorizer does not take.
    runCapability(Session.empty(), { capability: capabilities.update, params: { id: 1 }, authorizerData: { userId: 1 } }),
    // @ts-expect-error A bare authorizer, which is no capability.
    runCapability(Session.empty(), { capability: Require.user() }),
    // @ts-expect-error Several under keys, which runCapabilities decides.
    runCapability(Session.empty(), { readAll: { capability: capabilities.readAll } }),
]

export const ranOfAUnion = [capabilities.update, otherCapabilities.update].map(capability => [
    runCapability(Session.empty(), { capability, authorizerData: { userId: 1 } }).authorized,
    // @ts-expect-error The data every authorizer of the union needs, left out.
    runCapability(Session.empty(), { capability }),
])

const item = { name: 'Side', href: appHref('/side'), icon: faStar }

export const navTaken = defineNavDef([
    {
        ...item,
        key: 'several',
        needsCapabilities: () => [
            { capability: capabilities.readAll },
            { capability: capabilities.update, authorizerData: { userId: 1 } },
            { capability: capabilities.update, authorizerData: null },
        ],
    },
])

export const navRefusedDataOfAnother = defineNavDef([
    {
        ...item,
        key: 'several',
        // @ts-expect-error Data of another shape than the authorizer needs, in a list of several capabilities.
        needsCapabilities: () => [
            { capability: capabilities.readAll },
            { capability: capabilities.update, authorizerData: { groupId: 1 } },
        ],
    },
])

export const navRefusedWithoutData = defineNavDef([
    {
        ...item,
        key: 'several',
        // @ts-expect-error A capability whose authorizer needs data, given without it, in a list of several capabilities.
        needsCapabilities: () => [
            { capability: capabilities.readAll },
            { capability: capabilities.update },
        ],
    },
])

export const navRefusedAuthorizer = defineNavDef([
    {
        ...item,
        key: 'authorizer',
        // @ts-expect-error A bare authorizer, which no nav item takes.
        needsCapabilities: () => [Require.user()],
    },
])

export const navTakenAllOf = defineNavDef([
    {
        ...item,
        key: 'both',
        needsCapabilities: () => [
            { capability: capabilities.readAll },
            { allOf: [
                { capability: capabilities.readAll },
                { capability: capabilities.update, authorizerData: { userId: 1 } },
            ] },
        ],
    },
])

export const navRefusedDataOfAnotherInAllOf = defineNavDef([
    {
        ...item,
        key: 'both',
        // @ts-expect-error Data of another shape than the authorizer needs, inside an "all of".
        needsCapabilities: () => [{ allOf: [
            { capability: capabilities.readAll },
            { capability: capabilities.update, authorizerData: { groupId: 1 } },
        ] }],
    },
])

export const navRefusedWithoutDataInAllOf = defineNavDef([
    {
        ...item,
        key: 'both',
        // @ts-expect-error A capability whose authorizer needs data, given without it, inside an "all of".
        needsCapabilities: () => [{ allOf: [
            { capability: capabilities.readAll },
            { capability: capabilities.update },
        ] }],
    },
])

export const navRefusedEmptyAllOf = defineNavDef([
    {
        ...item,
        key: 'none',
        // @ts-expect-error An "all of" of nothing, which every session would pass.
        needsCapabilities: () => [{ allOf: [] }],
    },
])

export const navRefusedCapabilityBesideAllOf = defineNavDef([
    {
        ...item,
        key: 'both',
        // @ts-expect-error A capability beside an "all of" in one member, which would be dropped.
        needsCapabilities: () => [{ capability: capabilities.readAll, allOf: [{ capability: capabilities.readAll }] }],
    },
])

export const groupedNavRefusedWithoutData = defineGroupedNavDef([
    {
        header: { icon: faStar, title: 'Gruppe' },
        items: [{
            name: 'Side',
            href: appHref('/side'),
            key: 'update',
            // @ts-expect-error A capability whose authorizer needs data, given without it, in a group.
            needsCapabilities: () => [{ capability: capabilities.update }],
        }],
    },
])

const clientCapabilities = ClientCapabilities.from(capabilities)
const updateCapability = ClientCapabilities.under(clientCapabilities, 'update')
const updateAsOne = ClientCapabilities.bind(updateCapability, { authorizerData: { userId: 1 } })

export function InTheBrowser({ userId }: { userId: number | undefined }) {
    const allowed = useAllowed({
        update: updateAsOne,
        readAll: ClientCapabilities.under(clientCapabilities, 'readAll'),
        // Data that may not be there.
        updateOwn: userId === undefined ? null : ClientCapabilities.bind(updateCapability, { authorizerData: { userId } }),
    })
    // What it gives is what a page gives as `allowed`.
    const ofAPage: AllowedCapabilities<'update' | 'readAll' | 'updateOwn'> = allowed
    // @ts-expect-error A key that was not asked for.
    void allowed.destroy
    // @ts-expect-error The data the authorizer needs, still to bind.
    useAllowed({ update: updateCapability })
    // @ts-expect-error A plain capability, which ClientCapabilities did not make.
    useAllowed({ readAll: capabilities.readAll })
    // @ts-expect-error A plain capability with its data beside it, as a page declares it.
    useAllowed({ update: { capability: capabilities.update, authorizerData: { userId: 1 } } })
    // @ts-expect-error A group, which is no entry.
    useAllowed({ all: clientCapabilities })
    // @ts-expect-error The same is asked for a session that is given.
    allowedFor(Session.empty(), { update: updateCapability })
    return ofAPage.update.authorized && allowed.readAll.authorized
}
