'use client'
import { ConfirmLinkOwUserResult, ConfirmLinkOwUserSubmitter } from './confirmLinkOwUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    token: string,
    loginPath: AppHref,
    linkRequest: {
        targetUsername: string,
        feideName: string,
        feideEmail: string,
    },
}

export default function ConfirmLinkOwUserForm({ token, loginPath, linkRequest }: PropTypes) {
    return <ConfirmLinkOwUserSubmitter params={{ token }} submitButton={false}>
        <ConfirmLinkOwUserResult>
            {linked => (linked === undefined
                ? <>
                    <h2 className="text-base-content">Bekreft kobling</h2>
                    <Form.Text><p>
                        Du er i ferd med å koble Feide-innloggingen til
                        {' '}<strong>{linkRequest.feideName} ({linkRequest.feideEmail})</strong>{' '}
                        til den gamle brukeren din fra Omegaveven, <strong>{linkRequest.targetUsername}</strong>.
                        Etterpå kan denne Feide-innloggingen logge inn som deg.
                    </p></Form.Text>
                    <Form.Text><p>
                        <strong>Er ikke dette din Feide-innlogging, skal du ikke bekrefte.</strong>
                    </p></Form.Text>
                    <Form.Text><p>
                        Den midlertidige brukeren som ble opprettet ved Feide-innloggingen blir slettet,
                        og du må logge inn med Feide på nytt etterpå.
                    </p></Form.Text>
                    <Form.SubmitButton>Koble Feide-innloggingen til denne brukeren</Form.SubmitButton>
                </>
                : <>
                    <h1>Brukeren er koblet!</h1>
                    <p>
                        Feide-innloggingen er nå koblet til den gamle brukeren din.
                        Logg inn med Feide på nytt for å fortsette registreringen.
                    </p>
                    <SiteLink href={loginPath}>Til innlogging</SiteLink>
                </>
            )}
        </ConfirmLinkOwUserResult>
    </ConfirmLinkOwUserSubmitter>
}
