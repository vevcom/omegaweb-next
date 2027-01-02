import {
    DestroyOidcServiceSubmitter,
    RenewOidcServiceSecretSubmitter,
    SetRolesOfOidcServiceSubmitter,
    UpdateOidcServiceSubmitter,
} from './OidcServiceSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import type { oidcServiceOperations } from '@/services/auth/oidc/services/operations'

type PropTypes = {
    service: Awaited<ReturnType<typeof oidcServiceOperations.readAll>>[number],
    /** Every role, those the service reads among them. */
    roles: { id: number, name: string }[],
}

export default function OidcServiceSettings({ service, roles }: PropTypes) {
    const popUpKey = `OidcServiceSettings ${service.id}`
    const params = { id: service.id }

    return (
        <SettingsHeaderItemPopUp popUpKey={popUpKey} ariaLabel={`Innstillinger for ${service.name}`}>
            <Form.Form
                submitter={Submitter.bind(UpdateOidcServiceSubmitter, { params })}
                defaultValues={{ name: service.name, redirectUris: service.redirectUris, scopes: service.scopes }}
                title={`Endre ${service.name}`}
                submitText="Lagre"
                className="min-w-[50vw]"
                closePopUpOnSuccess={popUpKey}
                refreshOnSuccess
            />
            {roles.length > 0 && (
                <Form.Form
                    submitter={Submitter.bind(SetRolesOfOidcServiceSubmitter, { params })}
                    props={{ options: roles.map(role => ({ value: role.id, label: role.name })) }}
                    defaultValues={{
                        roleIds: service.roles.map(role => role.id),
                        basedOnRoleIds: service.roles.map(role => role.id),
                    }}
                    title="Roller tjenesten leser"
                    submitText="Lagre rollene"
                    saveBar
                    refreshOnSuccess
                />
            )}
            {service.hasSecret && (
                <Form.Form
                    submitter={Submitter.bind(RenewOidcServiceSecretSubmitter, { params })}
                    submitText="Lag ny hemmelighet"
                    confirmation={
                        `Vil du lage en ny hemmelighet for «${service.name}»? Den gamle slutter å virke med en gang, `
                        + 'så ingen får logget inn der før tjenesten har fått den nye.'
                    }
                />
            )}
            <Form.Form
                submitter={Submitter.bind(DestroyOidcServiceSubmitter, { params })}
                submitText="Fjern tjenesten"
                submitColor="error"
                confirmation={`Er du sikker på at du vil fjerne «${service.name}»? Da får ingen logget inn der lenger.`}
                refreshOnSuccess
            />
        </SettingsHeaderItemPopUp>
    )
}
