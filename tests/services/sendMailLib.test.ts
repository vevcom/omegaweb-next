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
    const sent = outcomes.map((outcome): MailOutcome => (
        outcome === 'TAKEN' || outcome === 'NOT_ASKED' ? { outcome } : { outcome, error: new Error('not taken') }
    ))
    expect(sendMailLib.serverHas(sent)).toBe(has)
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
