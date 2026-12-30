import type { MailOutcome } from './types'

export const sendMailLib = { serverHas, isLeft, reasonOf } as const

/** What the mail server has of several mails. `SOME` is also when it only may have them, see `LOST`. */
function serverHas(sent: MailOutcome[]): 'SOME' | 'NONE' | 'NONE_SINCE_AWAY' {
    if (sent.some(({ outcome }) => outcome === 'TAKEN' || outcome === 'LOST')) return 'SOME'
    return sent.some(({ outcome }) => outcome === 'UNREACHED') ? 'NONE_SINCE_AWAY' : 'NONE'
}

/** Whether the mail server may still take the mail. */
function isLeft({ outcome }: MailOutcome) {
    return outcome !== 'TAKEN' && outcome !== 'REFUSED'
}

/** Why the first of those left was not taken, for the log. */
function reasonOf(sent: MailOutcome[]) {
    return sent.flatMap(one => (isLeft(one) && 'error' in one ? [one.error] : [])).at(0)
}
