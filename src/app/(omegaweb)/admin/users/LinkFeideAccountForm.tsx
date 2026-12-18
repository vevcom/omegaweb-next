'use client'
import { LinkFeideAccountField, LinkFeideAccountResult, LinkFeideAccountSubmitter } from './linkFeideAccountSubmitters'
import { Form } from '@/components/Form/Declared/Form'

/**
 * Admin safety net for the Feide account linking of migrated users: moves the Feide
 * account from an accidentally created duplicate user onto the user's migrated,
 * unclaimed user, and deletes the duplicate.
 */
export default function LinkFeideAccountForm() {
    return <LinkFeideAccountSubmitter title="Flytt Feide-innlogging" submitButton={false}>
        <Form.Text><p>
            Flytter Feide-innloggingen fra en duplikatbruker opprettet ved Feide-innlogging til en
            gammel bruker fra Omegaveven som ikke er koblet til noen innlogging, og sletter
            duplikatbrukeren. Det går også om duplikatbrukeren har fullført registreringen; passordet
            og det den har godtatt slettes med den.
        </p></Form.Text>
        <LinkFeideAccountField kind="string" name="fromUsername" label="Brukernavn på duplikatbrukeren" />
        <LinkFeideAccountField kind="string" name="toUsername" label="Brukernavn på den gamle brukeren" />
        <Form.SubmitButton>Flytt Feide-innlogging</Form.SubmitButton>
        <LinkFeideAccountResult>
            {moved => <p>{moved === undefined ? '' : 'Feide-innloggingen er flyttet og duplikatbrukeren slettet.'}</p>}
        </LinkFeideAccountResult>
    </LinkFeideAccountSubmitter>
}
