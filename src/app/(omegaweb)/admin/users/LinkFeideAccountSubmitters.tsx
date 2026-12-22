'use client'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const LinkFeideAccountSubmitter = Submitter.fromCapability({
    capability: authCapabilities.adminLinkFeideAccount,
}, ({ Field, Result }) => <>
    <Form.Text><p>
        Flytter Feide-innloggingen fra en duplikatbruker opprettet ved Feide-innlogging til en
        gammel bruker fra Omegaveven som ikke er koblet til noen innlogging, og sletter
        duplikatbrukeren. Det går også om duplikatbrukeren har fullført registreringen; passordet
        og det den har godtatt slettes med den.
    </p></Form.Text>
    <Field kind="string" name="fromUsername" label="Brukernavn på duplikatbrukeren" />
    <Field kind="string" name="toUsername" label="Brukernavn på den gamle brukeren" />
    <Form.SubmitButton>Flytt Feide-innlogging</Form.SubmitButton>
    <Result>
        {moved => <p>{moved === undefined ? '' : 'Feide-innloggingen er flyttet og duplikatbrukeren slettet.'}</p>}
    </Result>
</>)
