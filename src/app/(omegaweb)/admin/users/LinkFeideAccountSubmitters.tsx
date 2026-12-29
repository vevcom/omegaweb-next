'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const LinkFeideAccountSubmitter = Submitter.fromCapability({
    capability: authCapabilities.adminLinkFeideAccount,
}, ({ Field, Values, Result }) => <>
    <Form.Text><p>
        Flytter Feide-innloggingen fra en duplikatbruker opprettet ved Feide-innlogging til en
        gammel bruker fra Omegaveven som ikke er koblet til noen innlogging, og sletter
        duplikatbrukeren. Det går også om duplikatbrukeren har fullført registreringen; passordet
        og det den har godtatt slettes med den.
    </p></Form.Text>
    <Field kind="string" name="fromUsername" label="Brukernavn på duplikatbrukeren" />
    <Field kind="string" name="toUsername" label="Brukernavn på den gamle brukeren" />
    <Values of={['fromUsername', 'toUsername']}>{([fromUsername, toUsername]) => (
        <Form.SubmitButton confirmation={{ confirm: true, text: questionOf(fromUsername, toUsername) }}>
            Flytt Feide-innlogging
        </Form.SubmitButton>
    )}</Values>
    <Result>
        {moved => <p>{moved === undefined ? '' : 'Feide-innloggingen er flyttet og duplikatbrukeren slettet.'}</p>}
    </Result>
</>)

function questionOf(fromUsername?: string, toUsername?: string) {
    const duplicate = fromUsername?.trim() ? `brukeren «${fromUsername.trim()}»` : 'duplikatbrukeren'
    const target = toUsername?.trim() ? `«${toUsername.trim()}»` : 'den gamle brukeren'
    return `Er du sikker på at du vil flytte Feide-innloggingen til ${target} og slette ${duplicate}? `
        + 'Dette kan ikke angres.'
}
