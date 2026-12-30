import type { Awaitable } from '@/lib/awaitable'
import type { Handover, Lane, MailPool, OutgoingMail, ServerLimits } from '@/lib/smtp/types'

/** What became of one of several mails. `NOT_ASKED` is one whose turn never came. */
export type MailOutcome = Handover | { outcome: 'NOT_ASKED' }

export type MailFor<Recipient> = { recipient: Recipient, mail: OutgoingMail }

export type SentTo<Recipient> = { recipient: Recipient } & MailOutcome

/** How the app sends mail: a mail someone waits for on `single`, and those to many on `bulk`. */
export type MailSending = {
    server: ServerLimits,
    single: Lane,
    bulk: Lane & {
        /** How long a call goes on beginning mails. Those begun last still take their time. */
        beginWithinMs: number,
        /** How those the server would not take yet are asked for again, in rounds. */
        askAgain: {
            /** How many are asked for in a round, doubled for as long as the server takes them all. */
            roundSize: number,
            waitsMsWhileNoneTaken: number[],
        },
    },
}

export type MailPools = Record<'single' | 'bulk', MailPool>

export type OpenPools = (sending: MailSending) => Awaitable<MailPools>
