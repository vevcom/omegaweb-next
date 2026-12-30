import { notificationMethodLib } from '@/services/notifications/methods/lib'
import { describe, expect, test } from '@jest/globals'
import type { MailOutcome, SentTo } from '@/services/mail/send/types'
import type { EmailProgress, EmailStep } from '@/services/notifications/methods/types'

const now = new Date('2026-10-05T12:00:00Z').getTime()
const hoursAgo = (hours: number) => now - hours * 60 * 60 * 1000

describe('what a notification comes to after a round of its mails', () => {
    const noneOut: EmailProgress = { state: 'NONE_OUT', askFirst: [] }
    const someOut = (hours: number): EmailProgress => ({ state: 'SOME_OUT', askOnly: [1, 2, 3], since: hoursAgo(hours) })

    test.each<{
        about: string,
        before: EmailProgress,
        /** Of users 1, 2 and so on. */
        outcomes: MailOutcome['outcome'][],
        madeHoursAgo?: number,
        after: EmailStep,
    }>([
        { about: 'no valid mail', before: noneOut, outcomes: [], after: { state: 'OVER', givenUp: 0 } },
        { about: 'no one left who wants it', before: someOut(1), outcomes: [], after: { state: 'OVER', givenUp: 0 } },
        { about: 'all taken', before: noneOut, outcomes: ['TAKEN', 'TAKEN'], after: { state: 'OVER', givenUp: 0 } },
        { about: 'some refused', before: noneOut, outcomes: ['TAKEN', 'REFUSED'], after: { state: 'OVER', givenUp: 0 } },
        {
            about: 'some left, however old it is', before: noneOut, madeHoursAgo: 25,
            outcomes: ['TAKEN', 'REFUSED', 'NOT_ASKED', 'NOT_NOW'],
            after: { state: 'SOME_OUT', askOnly: [3, 4], since: now },
        },
        {
            about: 'none taken, but one lost', before: noneOut,
            outcomes: ['NOT_NOW', 'LOST'], after: { state: 'SOME_OUT', askOnly: [1, 2], since: now },
        },
        {
            about: 'none taken', before: noneOut, madeHoursAgo: 23,
            outcomes: ['REFUSED', 'NOT_ASKED', 'NOT_NOW'], after: { state: 'NONE_OUT', askFirst: [2, 3] },
        },
        {
            about: 'none taken for almost a day', before: noneOut, madeHoursAgo: 23.99,
            outcomes: ['REFUSED', 'NOT_ASKED', 'NOT_NOW'], after: { state: 'NONE_OUT', askFirst: [2, 3] },
        },
        {
            about: 'none taken for a day', before: noneOut, madeHoursAgo: 24,
            outcomes: ['REFUSED', 'NOT_ASKED', 'NOT_NOW'], after: { state: 'OVER', givenUp: 3 },
        },
        {
            about: 'the server away, however old it is', before: noneOut, madeHoursAgo: 25,
            outcomes: ['NOT_ASKED', 'UNREACHED'], after: { state: 'NONE_OUT', askFirst: [1, 2] },
        },
        { about: 'the last ones taken', before: someOut(1), outcomes: ['TAKEN'], after: { state: 'OVER', givenUp: 0 } },
        { about: 'the last ones refused', before: someOut(25), outcomes: ['REFUSED'], after: { state: 'OVER', givenUp: 0 } },
        {
            about: 'none of the last ones taken', before: someOut(23.99), madeHoursAgo: 48,
            outcomes: ['NOT_NOW', 'REFUSED'], after: { state: 'SOME_OUT', askOnly: [1], since: hoursAgo(23.99) },
        },
        {
            about: 'none of the last ones taken for a day', before: someOut(24),
            outcomes: ['NOT_NOW', 'TAKEN', 'REFUSED'], after: { state: 'OVER', givenUp: 2 },
        },
        {
            about: 'the server away for the last ones', before: someOut(23),
            outcomes: ['UNREACHED'], after: { state: 'SOME_OUT', askOnly: [1], since: hoursAgo(23) },
        },
        {
            about: 'the server away for the last ones for a day', before: someOut(24),
            outcomes: ['UNREACHED'], after: { state: 'OVER', givenUp: 1 },
        },
    ])('$before.state, then $about: $after.state', ({ before, outcomes, madeHoursAgo = 0, after }) => {
        expect(notificationMethodLib.afterRound(before, sentWith(outcomes), { createdAt: hoursAgo(madeHoursAgo), now }))
            .toEqual(after)
    })
})

test.each<{ of: string, progress: EmailProgress, createdHoursAgo: number, isTooLate: boolean }>([
    {
        of: 'its making, just under a day ago',
        progress: { state: 'NONE_OUT', askFirst: [] },
        createdHoursAgo: 23.99,
        isTooLate: false,
    },
    { of: 'its making, a day ago', progress: { state: 'NONE_OUT', askFirst: [] }, createdHoursAgo: 24, isTooLate: true },
    {
        of: 'when the server first had some, though it is older',
        progress: { state: 'SOME_OUT', askOnly: [1], since: hoursAgo(1) },
        createdHoursAgo: 30,
        isTooLate: false,
    },
    {
        of: 'when the server first had some, a day ago',
        progress: { state: 'SOME_OUT', askOnly: [1], since: hoursAgo(24) },
        createdHoursAgo: 30,
        isTooLate: true,
    },
])('whether it is too late to try a notification again is counted from $of', ({ progress, createdHoursAgo, isTooLate }) => {
    expect(notificationMethodLib.isTooLate(progress, { createdAt: hoursAgo(createdHoursAgo), now })).toBe(isTooLate)
})

test.each([
    { outcome: 'TAKEN', queuedHoursAgo: 1, fate: 'SENT' },
    { outcome: 'REFUSED', queuedHoursAgo: 1, fate: 'SKIPPED' },
    { outcome: 'NOT_NOW', queuedHoursAgo: 71, fate: 'KEPT' },
    { outcome: 'NOT_NOW', queuedHoursAgo: 72, fate: 'GIVEN_UP' },
    { outcome: 'LOST', queuedHoursAgo: 71, fate: 'KEPT' },
    { outcome: 'LOST', queuedHoursAgo: 72, fate: 'GIVEN_UP' },
    { outcome: 'UNREACHED', queuedHoursAgo: 73, fate: 'KEPT' },
] as const)('a digest queued $queuedHoursAgo hours ago whose mail is $outcome is $fate', (
    { outcome, queuedHoursAgo, fate }
) => {
    expect(notificationMethodLib.digestAfterTry(outcome, { newestQueuedAt: hoursAgo(queuedHoursAgo), now })).toBe(fate)
})

function sentWith(outcomes: MailOutcome['outcome'][]) {
    return outcomes.map((outcome, index): SentTo<number> => {
        const recipient = index + 1
        return outcome === 'TAKEN' || outcome === 'NOT_ASKED'
            ? { recipient, outcome }
            : { recipient, outcome, error: new Error('not taken') }
    })
}
