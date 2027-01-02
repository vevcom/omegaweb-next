'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { oidcRoleGroupsContract } from '@/services/auth/oidc/roles/subservice/contract'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'

export const ConnectGroupToOidcRoleSubmitter = Submitter.fromContract({
    entry: oidcRoleGroupsContract.connectGroup,
}, ({ Field }) => ({ options }: { options: { value: number, label: string }[] }) => <>
    <Form.Text>
        Alle aktive medlemmer av gruppen får rollen, og det den gir i tjenestene som leser den. De som blir med i gruppen
        senere, får den også.
    </Form.Text>
    <Field kind="select" name="groupId" label="Gruppe" options={[{ value: null, label: 'Velg en gruppe' }, ...options]} />
</>)

export const DisconnectGroupFromOidcRoleSubmitter = Submitter.fromContract({
    entry: oidcRoleGroupsContract.disconnectGroup,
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
            + 'Medlemmene beholder den bare hvis de har den på en annen måte.'
        }
    >
        <FontAwesomeIcon icon={faXmark} />
    </Form.UnstyledSubmitButton>
</>)
