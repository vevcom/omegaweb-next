import {
    DestroyOidcServiceSubmitter,
    RenewOidcServiceSecretSubmitter,
    UpdateOidcServiceSubmitter,
} from './OidcServiceSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import type { oidcServiceOperations } from '@/services/auth/oidc/services/operations'

type PropTypes = {
    service: Awaited<ReturnType<typeof oidcServiceOperations.readAll>>[number],
}

export default function OidcServiceSettings({ service }: PropTypes) {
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
