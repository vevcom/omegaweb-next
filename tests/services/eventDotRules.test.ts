import { prisma } from '@/prisma-pn-client-instance'
import { describe, expect, jest, test } from '@jest/globals'
import type { eventDotRules } from '@/services/events/dotRules'

/** Other numbers than the app's, so that what follows them is seen to come from the configuration. */
const mockRules: typeof eventDotRules = {
    suggested: {
        ORDINARY: { NO_SHOW: 1, LATE_DEREGISTRATION: 2, LATE_ARRIVAL: 1, BEHAVIOUR: 1 },
        COMPANY_PRESENTATION: { NO_SHOW: 1, LATE_DEREGISTRATION: 5, LATE_ARRIVAL: 1, BEHAVIOUR: 1 },
        SPEED_INTERVIEW: { NO_SHOW: 1, LATE_DEREGISTRATION: 6, LATE_ARRIVAL: 1, BEHAVIOUR: 1 },
    },
    lateDeregistration: {
        freeHoursAfterRegistrationCloses: 3,
        freeUntilHoursBeforeEvent: 30,
        freeHoursAfterPlaceFromWaitingList: 7,
    },
    mostAtOnce: 7,
    atRegistration: [
        { activeDots: 1, punishment: { type: 'timeout', punishmentMinutes: 45 } },
        { activeDots: 6, punishment: { type: 'ban' } },
    ],
}
jest.mock('../../src/services/events/dotRules', () => ({ eventDotRules: mockRules }))
const loadingOperations = import('@/services/events/registration/operations')
const loadingSchemas = Promise.all([
    import('@/services/events/registration/schemas'),
    import('@/services/events/deregistration/schemas'),
])

describe('the rules of dots at events, changed in the configuration', () => {
    test('hold a user back at registration from each step to the next', async () => {
        const { eventRegistrationOperations } = await loadingOperations
        const user = await createUser()
        const punishment = () => eventRegistrationOperations.readDotPunishmentOfUser.internalCall({
            params: { userId: user.id },
        })
        const give = (value: number) => prisma.dot.create({
            data: { value, reason: 'Kom for sent', userId: user.id, accuserId: user.id },
        })

        expect(await punishment()).toEqual({ type: 'none' })
        await give(1)
        expect(await punishment()).toEqual({ type: 'timeout', punishmentMinutes: 45 })
        await give(4)
        expect(await punishment()).toEqual({ type: 'timeout', punishmentMinutes: 45 })
        await give(1)
        expect(await punishment()).toEqual({ type: 'ban' })
    })

    test('say the most dots each may be given at once, and refuse more', async () => {
        const [{ eventRegistrationDataFieldSchemas }, { eventDeregistrationDataFieldSchemas }] = await loadingSchemas
        const { value } = eventRegistrationDataFieldSchemas.shape
        const { dots } = eventDeregistrationDataFieldSchemas.shape
        expect(value.safeParse(7).success).toBe(true)
        expect(value.safeParse(8).error?.issues[0].message).toBe('Kan gi høyst 7 prikker om gangen.')
        expect(dots.safeParse(7).success).toBe(true)
        expect(dots.safeParse(8).error?.issues[0].message).toBe('En avmelding kan gi høyst 7 prikker.')
    })
})

function createUser() {
    return prisma.user.create({
        data: {
            username: 'dotrules',
            email: 'dotrules@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
}
