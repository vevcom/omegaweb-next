import { sendMailLib } from '@/services/mail/send/lib'
import { expect, test } from '@jest/globals'
import type { MailOutcome } from '@/services/mail/send/types'

test.each([
    { outcomes: ['REFUSED', 'NOT_NOW', 'NOT_ASKED'], has: 'NONE' },
    { outcomes: ['REFUSED', 'NOT_NOW', 'NOT_ASKED', 'UNREACHED'], has: 'NONE_SINCE_AWAY' },
    { outcomes: ['UNREACHED', 'LOST'], has: 'SOME' },
    { outcomes: ['UNREACHED', 'TAKEN'], has: 'SOME' },
    { outcomes: [], has: 'NONE' },
] as const)('of mails that were $outcomes the server has $has', ({ outcomes, has }) => {
    expect(sendMailLib.serverHas(outcomes.map(outcomeOf))).toBe(has)
})

test('the reason mails are left is that of the first of them, and not of one refused for good', () => {
    const [refused, first, second] = [new Error('refused'), new Error('first'), new Error('second')]
    expect(sendMailLib.reasonOf([
        { outcome: 'NOT_ASKED' },
        { outcome: 'REFUSED', error: refused },
        { outcome: 'NOT_NOW', error: first },
        { outcome: 'LOST', error: second },
    ])).toBe(first)
})

test.each([
    { outcomes: ['TAKEN', 'TAKEN'], next: { size: 40, noneTakenInARow: 0 } },
    { outcomes: ['TAKEN', 'NOT_NOW'], next: { size: 10, noneTakenInARow: 0 } },
    { outcomes: ['REFUSED', 'NOT_NOW'], next: { size: 10, noneTakenInARow: 3 } },
    { outcomes: ['NOT_ASKED'], next: { size: 10, noneTakenInARow: 3 } },
] as const)('after a round of 20 whose mails were $outcomes the next is of $next.size', ({ outcomes, next }) => {
    const round = { size: 20, noneTakenInARow: 2 }
    const askAgain = { roundSize: 10, waitsMsWhileNoneTaken: [] }
    expect(sendMailLib.roundAfter(round, outcomes.map(outcomeOf), askAgain)).toEqual(next)
})

function outcomeOf(outcome: MailOutcome['outcome']): MailOutcome {
    return outcome === 'TAKEN' || outcome === 'NOT_ASKED' ? { outcome } : { outcome, error: new Error('not taken') }
}
