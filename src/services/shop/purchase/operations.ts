import '@ow-server-only'
import { purchaseContract } from './contract'
import { texts } from '@/services/shop/texts'
import { ServiceError } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import { userOperations } from '@/services/users/operations'
import { groupOperations } from '@/services/groups/operations'
import { shopOperations } from '@/services/shop/shop/operations'
import { purchaseCreation } from '@/services/shop/purchase/creation/operations'
import { PurchaseMethod } from '@/prisma-generated-pn-types'

/**
 * The kiosk buying for a user it has identified, charged to that user's account. Defined outside
 * the operations object so `createByStudentCard` can call it without referring to the object.
 */
const createOnBehalf = purchaseCreation(PurchaseMethod.STUDENT_CARD).implement(purchaseContract.createOnBehalf, {
    authorizerData: async ({ params, data, prisma }) => {
        const [membershipsOfUser, visibility] = await Promise.all([
            groupOperations.readMembershipsOfUserOfAllTypes.internalCall({ params: { userId: params.userId } }),
            shopOperations.visibility.internal.readDoubleLevelMatrix.internalCall({
                params: { shopId: data.shopId },
                prisma,
            }),
        ])
        return { membershipsOfUser, visibility }
    },
    ownershipCheck: () => true,
})

export const purchaseOperations = {
    create: purchaseCreation(PurchaseMethod.WEB).implement(purchaseContract.create, {
        authorizerData: async ({ params, data, prisma }) => ({
            userId: params.userId,
            visibility: await shopOperations.visibility.internal.readDoubleLevelMatrix.internalCall({
                params: { shopId: data.shopId },
                prisma,
            }),
        }),
        ownershipCheck: () => true,
    }),

    createOnBehalf,

    /**
     * Resolves a student card to its owner and buys on their behalf. The caller's permission is
     * checked before the card is looked up, so the endpoint tells no one else whether a card is
     * bound to a user; the owner's own access to the shop is checked by `createOnBehalf`.
     */
    createByStudentCard: defineOperation(purchaseContract.createByStudentCard, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ data, caller }) => {
            const user = await readCardOwner(data.studentCard)
            return createOnBehalf({
                params: { userId: user.id },
                data: { shopId: data.shopId, products: data.products },
                caller,
            })
        },
    }),
} as const

/** The user a student card is bound to, with the kiosk's own message when there is none. */
async function readCardOwner(studentCard: string) {
    try {
        return await userOperations.read.internalCall({
            params: { studentCard },
        })
    } catch (error) {
        if (error instanceof ServiceError && error.errorCode === 'NOT FOUND') {
            throw new ServiceError('NOT FOUND', texts.cardWithoutUser)
        }
        throw error
    }
}
