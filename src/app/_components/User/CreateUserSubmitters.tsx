'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const CreateUserSubmitter = Submitter.fromCapability({ capability: userCapabilities.create }, ({ Field }) => <>
    <Field kind="string" label="E-post" name="email"/>
    <Field kind="string" label="Brukernavn" name="username"/>
    <Field kind="string" label="Fornavn" name="firstname"/>
    <Field kind="string" label="Etternavn" name="lastname"/>
    <Form.Text>
        <p>
            Når en bruker opprettes, får brukeren tilsendt en e-post med en lenke for å fullføre registreringen.
        </p>
    </Form.Text>
</>)
