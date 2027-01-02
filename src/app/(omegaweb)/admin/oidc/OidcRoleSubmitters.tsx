'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { oidcRoleCapabilities } from '@/capabilities/auth/oidc/roles/capabilities'

export const CreateOidcRoleSubmitter = Submitter.fromCapability({
    capability: oidcRoleCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Form.Text>
        Navnet er det tjenestene kjenner rollen igjen på, og kan ikke endres etterpå. Skriv det med store bokstaver, og la
        det si hva rollen gir, for eksempel KLATREKODER_LESE.
    </Form.Text>
    <Field kind="string" name="description" label="Hva rollen gir" />
</>)

export const UpdateOidcRoleSubmitter = Submitter.fromCapability({
    capability: oidcRoleCapabilities.update,
}, ({ Field }) => <Field kind="string" name="description" label="Hva rollen gir" />)

export const DestroyOidcRoleSubmitter = Submitter.fromCapability({
    capability: oidcRoleCapabilities.destroy,
})
