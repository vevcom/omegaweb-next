import type { Awaitable } from '@/lib/awaitable'
import type { Handover, Lane, MailPool, OutgoingMail, ServerLimits } from '@/lib/smtp/types'

export type MailOutcome = Handover | { outcome: 'NOT_ASKED' }

export type MailFor<Recipient> = { recipient: Recipient, mail: OutgoingMail }

export type SentTo<Recipient> = { recipient: Recipient } & MailOutcome

export type Round = { size: number, noneTakenInARow: number }

/** How the app sends mail: a mail someone waits for on `single`, and those to many on `bulk`. */
export type MailSending = {
    server: ServerLimits,
    single: Lane,
    bulk: Lane & {
        beginWithinMs: number,
        askAgain: {
            roundSize: number,
            waitsMsWhileNoneTaken: number[],
        },
    },
}

export type MailPools = Record<'single' | 'bulk', MailPool>

export type OpenPools = (sending: MailSending) => Awaitable<MailPools>
