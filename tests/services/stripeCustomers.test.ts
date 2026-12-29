import { Require } from '@/auth/authorizer/Require'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import { stripe } from '@/lib/stripe'
import { prisma } from '@/prisma-pn-client-instance'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import { userOperations } from '@/services/users/operations'
import { queriesWaitForALock, settled } from 'tests/eventLock'
import { testSession } from 'tests/utils'
import { afterEach, describe, expect, jest, test } from '@jest/globals'

afterEach(() => {
    jest.restoreAllMocks()
})

test('one who makes a customer while another is being stored for the user is given that one', async () => {
    const { id: userId } = await createUser('stripeatonce')
    jest.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_test_last' } as never)

    const { asked } = await prisma.$transaction(async tx => {
        await tx.stripeCustomer.create({ data: { userId, customerId: 'cus_test_first' } })
        const waiting = settled(stripeCustomerOperations.readOrCreate.internalCall({ params: { userId } }))
        await queriesWaitForALock(1)
        return { asked: waiting }
    })

    expect(await asked).toEqual({ ok: true, value: { customerId: 'cus_test_first' } })
})

describe('creating a customer session', () => {
    test('one the customer\'s own authorizer refuses gets no session', async () => {
        const user = await createUser('stripesession')
        const session = testSession({ user, permissions: [], memberships: [] })
        jest.spyOn(stripe.customers, 'create').mockRejectedValue(new Error('The customer was let through'))
        // Both authorizers ask the same today, so the customer's is made to refuse the one it would let in.
        jest.spyOn(stripeCustomerCapabilities.readOrCreate.authorizer, 'data')
            .mockReturnValue(Require.userId().data({ userId: user.id + 1 }))

        await expect(stripeCustomerOperations.createSession({ params: { userId: user.id }, session }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })
})

function createUser(username: string) {
    return userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
}
