'use client'
import { LinkOwUserField, LinkOwUserResult, LinkOwUserSubmitter } from './linkOwUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { SiteName } from '@/lib/sites/site'

type PropTypes = {
    site: SiteName,
    userId: number,
    title?: string,
}

export default function LinkOwUserForm({ site, userId, title = 'Koble til gammel bruker' }: PropTypes) {
    return <LinkOwUserSubmitter
        params={{ userId, site }}
        authorizerData={{ userId }}
        title={title}
        submitButton={false}
    >
        <Form.Text><p>
            Hadde du bruker på gamle Omegaveven? Skriv inn det gamle brukernavnet ditt eller
            e-postadressen som var registrert på brukeren, så sender vi en bekreftelseslenke
            dit. Når du har bekreftet, blir denne Feide-innloggingen koblet til den gamle
            brukeren din.
        </p></Form.Text>
        <LinkOwUserField kind="string" name="usernameOrEmail" label="Gammelt brukernavn eller e-post" />
        <Form.SubmitButton>Send e-post</Form.SubmitButton>
        <LinkOwUserResult>
            {sent => <p>{sent === undefined ? '' : `
                Hvis brukeren finnes og ikke allerede er koblet til en innlogging, er det sendt
                en e-post til e-postadressen som er registrert på den, med en lenke for å
                bekrefte koblingen. Det kan ta noen minutter før den kommer fram.`}</p>}
        </LinkOwUserResult>
    </LinkOwUserSubmitter>
}
