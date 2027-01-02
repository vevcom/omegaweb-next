import '@ow-server-only'

import { companyUserPasswordExpiration } from '@/services/accountFlows/constants'
import { Html } from '@react-email/components'

/** Why a company user is sent the link: they are registered as a user, or have asked for it with a forgotten password. */
export type CompanyUserPasswordReason = 'REGISTERED' | 'FORGOTTEN'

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
    return (
        <Html>
            <h1>{forgotten ? 'Glemt passord' : 'Velg passord'}</h1>

            <p>Hei {firstname},</p>

            <p>
                {forgotten
                    ? 'Du får denne e-posten fordi du har trykket på «Glemt passord?» hos Contactor.'
                    : `Du er registrert som bruker for ${companyName} hos Contactor.`}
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
