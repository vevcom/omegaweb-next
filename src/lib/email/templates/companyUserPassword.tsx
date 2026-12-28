import '@ow-server-only'

import { companyUserPasswordExpiration } from '@/services/accountFlows/constants'
import { Html } from '@react-email/components'

/**
 * Why a company user is sent the link: they are registered as a user, have asked for it with a forgotten password,
 * or it was asked for on their page, by themself or by one who manages them.
 */
export type CompanyUserPasswordReason = 'REGISTERED' | 'FORGOTTEN' | 'LINK_ASKED_FOR'

/**
 * The mail a company user gets to choose a password: the first time, to be able to sign in at all,
 * and later to replace one they have forgotten.
 */
export function CompanyUserPasswordTemplate({
    firstname,
    companyName,
    email,
    link,
    reason,
}: {
    firstname: string,
    companyName: string,
    email: string,
    link: string,
    reason: CompanyUserPasswordReason,
}) {
    const forgotten = reason === 'FORGOTTEN'
    const whyItIsSent = {
        REGISTERED: `Du er registrert som bruker for ${companyName} hos Contactor.`,
        FORGOTTEN: 'Du får denne e-posten fordi du har trykket på «Glemt passord?» hos Contactor.',
        LINK_ASKED_FOR:
            'Du får denne e-posten fordi det er bedt om en lenke for å velge passord for brukeren din hos Contactor.',
    } satisfies Record<CompanyUserPasswordReason, string>
    return (
        <Html>
            <h1>{forgotten ? 'Glemt passord' : 'Velg passord'}</h1>

            <p>Hei {firstname},</p>

            <p>
                {whyItIsSent[reason]}
                {' '}Trykk på denne <a href={link}>lenken</a> for å
                velge et {forgotten ? 'nytt passord' : 'passord'} og logge inn.
                Lenken blir ugyldig etter {companyUserPasswordExpiration / (60 * 60)} timer, og når passordet er valgt.
            </p>

            <p>Du logger inn med e-postadressen din, <strong>{email}</strong>.</p>

            <p>
                {forgotten ? 'Hvis du ikke har trykket på «Glemt passord?»' : 'Hvis du ikke kjenner til dette'},
                kan du bare se bort fra denne e-posten.
            </p>

            <p>
                Med vennlig hilsen<br/>
                Contactor
            </p>
        </Html>
    )
}
