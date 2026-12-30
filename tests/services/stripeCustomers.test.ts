import { Require } from '@/auth/authorizer/Require'
import { prisma } from '@/prisma-pn-client-instance'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import { stripe } from '@/lib/stripe'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import { createTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import Stripe from 'stripe'
import { randomUUID } from 'crypto'

describe('creating a customer session', () => {
    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('one the customer\'s own authorizer refuses gets no session', async () => {
        const user = await createTestUser('stripesession')
        const session = testSession({ user, permissions: [], memberships: [] })
        jest.spyOn(stripe.customers, 'create').mockRejectedValue(new Error('The customer was let through'))
        // Both authorizers ask the same today, so the customer's is made to refuse the one it would let in.
        jest.spyOn(stripeCustomerCapabilities.readOrCreate.authorizer, 'data')
            .mockReturnValue(Require.userId().data({ userId: user.id + 1 }))

        await expect(stripeCustomerOperations.createSession({ params: { userId: user.id }, session }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })
})

describe('the Stripe customer of a user', () => {
    afterEach(() => {
        jest.restoreAllMocks()
    })

    const readOrCreate = (userId: number) => stripeCustomerOperations.readOrCreate.internalCall({ params: { userId } })
    const storedCustomers = (userId: number) => prisma.stripeCustomer.findMany({
        where: { userId },
        select: { customerId: true },
    })

    /**
     * Stands in for the customers at Stripe, which gives a key it has seen its first answer, also the failure it
     * gives while it is `down`. Each call is answered once `callers` have called, so those at once have all read
     * that the user has none.
     */
    function mockCustomers({ callers = 1, down = false } = {}) {
        const service = { down }
        const answers = new Map<string, { id: string } | null>()
        let calls = 0
        let letAllGo: () => void = () => undefined
        const allHaveCalled = new Promise<void>(resolve => {
            letAllGo = resolve
        })
        const create = jest.fn(async (_: Stripe.CustomerCreateParams, options?: Stripe.RequestOptions) => {
            calls++
            const key = options?.idempotencyKey ?? `without a key ${calls}`
            if (!answers.has(key)) answers.set(key, service.down ? null : { id: `cus_${randomUUID()}` })
            if (calls >= callers) letAllGo()
            await allHaveCalled
            const answer = answers.get(key)
            if (!answer) throw new Stripe.errors.StripeAPIError({ type: 'api_error', statusCode: 500 })
            return answer
        })
        Object.assign(stripe.customers, { create })
        return { create, service, made: () => Array.from(answers.values()).filter(answer => answer !== null) }
    }

    test('is one, also when two requests at once find that there is none', async () => {
        const { id } = await createTestUser('stripetwoatonce')
        const { made } = mockCustomers({ callers: 2 })

        const [first, second] = await Promise.all([readOrCreate(id), readOrCreate(id)])

        expect(made()).toHaveLength(1)
        expect(second).toEqual(first)
        expect(await storedCustomers(id)).toEqual([first])
    })

    test('is another than that of another user', async () => {
        const [one, other] = await Promise.all([createTestUser('stripeone'), createTestUser('stripeother')])
        mockCustomers()

        expect(await readOrCreate(one.id)).not.toEqual(await readOrCreate(other.id))
    })

    test('is made once', async () => {
        const { id, email, firstname, lastname } = await createTestUser('stripeonce')
        const { create } = mockCustomers()
        const made = await readOrCreate(id)
        jest.spyOn(stripe.customers, 'retrieve').mockResolvedValue({ email, name: `${firstname} ${lastname}` } as never)

        expect(await readOrCreate(id)).toEqual(made)

        expect(create).toHaveBeenCalledTimes(1)
    })

    test('is made by the next request when Stripe fails the first, and nothing is stored before', async () => {
        const { id } = await createTestUser('stripefails')
        const { made, service } = mockCustomers({ down: true })

        await expect(readOrCreate(id)).rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })
        expect(await storedCustomers(id)).toEqual([])

        service.down = false
        const stored = await readOrCreate(id)
        expect(made()).toEqual([{ id: stored.customerId }])
        expect(await storedCustomers(id)).toEqual([stored])
    })

    test('is not made without the key while another request is making it', async () => {
        const { id } = await createTestUser('stripeinuse')
        const { create } = mockCustomers()
        create.mockRejectedValueOnce(new Stripe.errors.StripeAPIError({ type: 'api_error', statusCode: 409 }))

        await expect(readOrCreate(id)).rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })

        expect(create).toHaveBeenCalledTimes(1)
    })

    test('is asked for with a new key once the user has changed', async () => {
        const { id } = await createTestUser('stripechanged')
        const { create } = mockCustomers()
        create.mockRejectedValueOnce(new Error('The answer was lost'))
        await expect(readOrCreate(id)).rejects.toMatchObject({ errorCode: 'UNKNOWN ERROR' })

        await prisma.user.update({ where: { id }, data: { email: 'stripechanged-new@example.com' } })
        await readOrCreate(id)

        // Stripe refuses a key it has seen when the details are others.
        const [lost, sent] = create.mock.calls.map(([, options]) => options?.idempotencyKey)
        expect(sent).not.toBe(lost)
    })
})
