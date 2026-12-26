import { eventDeregistrationDataFieldSchemas } from '@/services/events/deregistration/schemas'
import { eventDotRules } from '@/services/events/dotRules'
import { eventRegistrationDataFieldSchemas } from '@/services/events/registration/schemas'
import { dotDataFieldSchemas } from '@/services/dots/schemas'
import { describe, expect, test } from '@jest/globals'

/** What a change of the configuration may get wrong. The numbers themselves are free to change. */
describe('the numbers of the rules of dots at events', () => {
    test.each(Object.entries(eventDotRules.suggested))('suggest what may be given at an event of the kind %s', (_, dots) => {
        expect(eventRegistrationDataFieldSchemas.shape.value.safeParse(dots.NO_SHOW).success).toBe(true)
        expect(eventDeregistrationDataFieldSchemas.shape.dots.safeParse(dots.LATE_DEREGISTRATION).success).toBe(true)
        expect(dotDataFieldSchemas.shape.value.safeParse(dots.LATE_ARRIVAL).success).toBe(true)
        expect(dotDataFieldSchemas.shape.value.safeParse(dots.BEHAVIOUR).success).toBe(true)
    })

    test('have the steps at registration from the fewest dots to the most', () => {
        const steps = eventDotRules.atRegistration.map(step => step.activeDots)
        expect(steps).toEqual(Array.from(new Set(steps)).sort((first, second) => first - second))
    })
})
