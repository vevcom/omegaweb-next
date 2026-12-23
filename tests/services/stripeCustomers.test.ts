import { Require } from '@/auth/authorizer/Require'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import { stripe } from '@/lib/stripe'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import { userOperations } from '@/services/users/operations'
import { testSession } from 'tests/utils'
import { afterEach, describe, expect, jest, test } from '@jest/globals'

describe('creating a customer session', () => {
    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('one the customer\'s own authorizer refuses gets no session', async () => {
        const user = await userOperations.create({
            data: {
                email: 'stripesession@omega.ntnu.no',
                firstname: 'Test',
                lastname: 'Testesen',
                username: 'stripesession',
                emailVerified: new Date().toISOString(),
            },
            bypassAuth: true,
        })
        const session = testSession({ user, permissions: [], memberships: [] })
        jest.spyOn(stripe.customers, 'create').mockRejectedValue(new Error('The customer was let through'))
        // Both authorizers ask the same today, so the customer's is made to refuse the one it would let in.
        jest.spyOn(stripeCustomerCapabilities.readOrCreate.authorizer, 'data')
            .mockReturnValue(Require.userId().data({ userId: user.id + 1 }))

        await expect(stripeCustomerOperations.createSession({ params: { userId: user.id }, session }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })
})
