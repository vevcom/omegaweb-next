'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const LinkOwUserSubmitter = Submitter.fromCapability(
    { capability: authCapabilities.sendLinkFeideAccountEmail },
    ({ Field, Result }) => <>
        <Form.Text><p>
            Hadde du bruker på gamle Omegaveven? Skriv inn det gamle brukernavnet ditt eller
            e-postadressen som var registrert på brukeren, så sender vi en bekreftelseslenke
            dit. Når du har bekreftet, blir denne Feide-innloggingen koblet til den gamle
            brukeren din.
        </p></Form.Text>
        <Field kind="string" name="usernameOrEmail" label="Gammelt brukernavn eller e-post" />
        <Form.SubmitButton.Styled>Send e-post</Form.SubmitButton.Styled>
        <Result>
            {sent => <p>{sent === undefined ? '' : `
                Hvis brukeren finnes og ikke allerede er koblet til en innlogging, er det sendt
                en e-post til e-postadressen som er registrert på den, med en lenke for å
                bekrefte koblingen. Det kan ta noen minutter før den kommer fram.`}</p>}
        </Result>
    </>,
)
