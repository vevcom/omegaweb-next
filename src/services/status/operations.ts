import '@ow-server-only'
import { statusKey } from './constants'
import { statusContract, statusInternalContract } from './contract'
import { declaredStatuses } from './declarations'
import { statusOidcRoleOperations } from './oidcRoles/operations'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { answerOf, listOf } from '@vevcom/status'
import type { statusParamsFieldSchemas } from './schemas'
import type { z } from 'zod'

const recordWorkerHeartbeat = defineSubOperation(statusInternalContract.recordWorkerHeartbeat, {
    read: false,
    operation: async ({ prisma }) => {
        const beatAt = new Date()
        await prisma.workerHeartbeat.upsert({ where: { id: 1 }, create: { id: 1, beatAt }, update: { beatAt } })
    },
})

export const statusOperations = {
    /** The entries of the status, as the protocol lists them. */
    list: defineOperation(statusContract.list, {
        read: true,
        authorizerData: ({ params }) => authorizerDataOf(params),
        operation: (_, visitor) => listOf(declaredStatuses, visitor ?? { mayAskRestricted: true }),
    }),
    /** What one entry answers, in the form of its type. */
    read: defineOperation(statusContract.read, {
        read: true,
        authorizerData: async ({ params }) => ({
            ...await authorizerDataOf(params),
            isOpen: declaredOf(params.name)?.access === 'open',
        }),
        operation: async ({ params }, visitor) => {
            const declared = declaredOf(params.name)
            if (!declared) throw new ServiceError('NOT FOUND', `Statusen har ingen oppføring som heter ${params.name}`)
            return answerOf(declared, visitor ?? { mayAskRestricted: true })
        },
    }),
    internal: {
        recordWorkerHeartbeat,
    },
} as const

/** The groups are read only for a user who gives no key, so that the key works while the database is away. */
async function authorizerDataOf({ key, hasUser }: Pick<z.output<typeof statusParamsFieldSchemas>, 'key' | 'hasUser'>) {
    const groupIdsOfRole = key === null && hasUser
        ? await statusOidcRoleOperations.readDetails.internal.readGroupIds.internalCall({})
        : []
    return { provided: key, expected: statusKey, groupIdsOfRole }
}

function declaredOf(name: string) {
    return declaredStatuses.find(declared => declared.name === name)
}
