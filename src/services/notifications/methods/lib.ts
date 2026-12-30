import { emailDispatch } from './constants'
import { sendMailLib } from '@/services/mail/send/lib'
import type { EmailProgress, EmailStep } from './types'
import type { SentTo } from '@/services/mail/send/types'

export const notificationMethodLib = { afterRound } as const

/**
 * What a notification comes to when its mails have been asked for once more. A round that asked for none is the last.
 *
 * @param at - When the notification was made, and when the round ended.
 */
function afterRound(
    before: EmailProgress,
    sent: SentTo<number>[],
    { createdAt, now }: { createdAt: number, now: number },
): EmailStep {
    if (sent.length === 0) return { state: 'OVER', givenUp: 0 }

    const left = sent.filter(sendMailLib.isLeft).map(({ recipient }) => recipient)
    const serverHas = sendMailLib.serverHas(sent)
    const isTooLongSince = (start: number) => now - start >= emailDispatch.giveUpAfterHours * 60 * 60 * 1000
    const givenUp: EmailStep = { state: 'OVER', givenUp: sent.filter(({ outcome }) => outcome !== 'TAKEN').length }

    if (before.state === 'NONE_OUT' && serverHas !== 'SOME') {
        // A server that was not there has said nothing of the mails, so they are not given up.
        return serverHas === 'NONE' && isTooLongSince(createdAt) ? givenUp : { state: 'NONE_OUT', askFirst: left }
    }

    if (left.length === 0) return { state: 'OVER', givenUp: 0 }
    const since = before.state === 'SOME_OUT' ? before.since : now
    return isTooLongSince(since) ? givenUp : { state: 'SOME_OUT', left, since }
}
