import type { MailOutcome, MailSending, Round } from './types'

export const sendMailLib = { serverHas, isLeft, reasonOf, roundAfter } as const

/** What the mail server has of several mails. `SOME` is also when it only may have them, see `LOST`. */
function serverHas(sent: MailOutcome[]): 'SOME' | 'NONE' | 'NONE_SINCE_AWAY' {
    if (sent.some(({ outcome }) => outcome === 'TAKEN' || outcome === 'LOST')) return 'SOME'
    return sent.some(({ outcome }) => outcome === 'UNREACHED') ? 'NONE_SINCE_AWAY' : 'NONE'
}

function isLeft({ outcome }: MailOutcome) {
    return outcome !== 'TAKEN' && outcome !== 'REFUSED'
}

function reasonOf(sent: MailOutcome[]) {
    return sent.flatMap(one => (isLeft(one) && 'error' in one ? [one.error] : [])).at(0)
}

function roundAfter(round: Round, sent: MailOutcome[], { roundSize }: MailSending['bulk']['askAgain']): Round {
    const taken = sent.filter(({ outcome }) => outcome === 'TAKEN').length
    const allWereTaken = taken === sent.length
    return {
        size: allWereTaken ? round.size * 2 : roundSize,
        noneTakenInARow: taken > 0 ? 0 : round.noneTakenInARow + 1,
    }
}
