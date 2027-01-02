'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { oidcRoleCapabilities } from '@/capabilities/auth/oidc/roles/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'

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

export const ConnectGroupToOidcRoleSubmitter = Submitter.fromCapability({
    capability: oidcRoleCapabilities.groups.connectGroup,
}, ({ Field }) => ({ options }: { options: { value: number, label: string }[] }) => <>
    <Form.Text>
        Alle aktive medlemmer av gruppen får rollen, og det den gir i tjenestene som leser den. De som blir med i gruppen
        senere, får den også.
    </Form.Text>
    <Field kind="select" name="groupId" label="Gruppe" options={[{ value: null, label: 'Velg en gruppe' }, ...options]} />
</>)

export const DisconnectGroupFromOidcRoleSubmitter = Submitter.fromCapability({
    capability: oidcRoleCapabilities.groups.disconnectGroup,
}, () => ({ roleName, groupName }: { roleName: string, groupName: string }) => <>
    <Form.SubmitError className="m-0 text-s" />
    <Form.UnstyledSubmitButton
        aria-label={`Fjern ${groupName}`}
        className="
            size-6 grid place-items-center rounded-full border-none bg-base-100 text-base-content cursor-pointer
            hover:bg-base-200
        "
        confirmation={
            `Vil du ta rollen ${roleName} fra ${groupName}? `
            + 'Medlemmene beholder den bare hvis en annen gruppe gir dem den.'
        }
    >
        <FontAwesomeIcon icon={faXmark} />
    </Form.UnstyledSubmitButton>
</>)

export const DestroyOidcRoleSubmitter = Submitter.fromCapability({
    capability: oidcRoleCapabilities.destroy,
})
