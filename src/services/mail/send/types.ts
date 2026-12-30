import type { Handover, OutgoingMail } from '@/lib/smtp/types'

/** What became of one of several mails. `NOT_ASKED` is one whose turn never came. */
export type MailOutcome = Handover | { outcome: 'NOT_ASKED' }

export type MailFor<Recipient> = { recipient: Recipient, mail: OutgoingMail }

export type SentTo<Recipient> = { recipient: Recipient } & MailOutcome
