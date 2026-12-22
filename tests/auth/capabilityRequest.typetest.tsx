import { serverPage, serverLayout } from '@/app/ServerPage'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import useAuthorizer from '@/hooks/capabilities/useAuthorizer'
import { defineNavDef } from '@/lib/navDef/navDef'
import { defineGroupedNavDef } from '@/lib/navDef/groupedNavDef'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import { faStar } from '@fortawesome/free-solid-svg-icons'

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
        authorizerData: ({ params }) => ({ userId: params.id }),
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

export function InTheBrowser() {
    const mayUpdate = useAuthorizer({ capability: capabilities.update, authorizerData: { userId: 1 } }).authorized
    const mayReadAll = useAuthorizer({ capability: capabilities.readAll }).authorized
    // @ts-expect-error The data the authorizer needs, left out.
    useAuthorizer({ capability: capabilities.update })
    // @ts-expect-error Data for an authorizer that needs none.
    useAuthorizer({ capability: capabilities.readAll, authorizerData: { userId: 1 } })
    return mayUpdate && mayReadAll
}
