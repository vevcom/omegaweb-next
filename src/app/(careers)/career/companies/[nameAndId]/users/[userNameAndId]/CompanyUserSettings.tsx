'use client'
import {
    DestroyCompanyUserSubmitter,
    UpdateCompanyUserRoleSubmitter,
    UpdateCompanyUserSubmitter,
} from '@/app/(careers)/career/companies/[nameAndId]/users/CompanyUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { companyUserAuthCapabilities } from '@/capabilities/careers/companies/users/auth/capabilities'
import type { AppHref } from '@/lib/sites/href'
import type { CompanyUserFiltered } from '@/services/careers/companies/users/types'

const SendPasswordLinkSubmitter = Submitter.fromCapability({
    capability: companyUserAuthCapabilities.sendPasswordLink,
}, ({ Result }) => <>
    <Form.Text>
        <p>
            Brukeren får en e-post med en lenke for å velge passord. En ny bruker fikk en da de
            ble registrert. Send en ny om den er utløpt, eller om passordet er glemt.
        </p>
    </Form.Text>
    <Result>{sentTo => sentTo && <Form.Text><p>Lenken er sendt til {sentTo}.</p></Form.Text>}</Result>
</>)

const ChangeEmailSubmitter = Submitter.fromCapability({
    capability: companyUserAuthCapabilities.registerNewEmail,
}, ({ Field, Result }) => ({ isSelf }: { isSelf: boolean }) => <>
    <Field kind="string" name="email" label="Ny e-post" />
    {isSelf && <Field kind="password" name="currentPassword" label="Passordet ditt" current />}
    <Result>{result => result && <Form.Text><p>
        {result.verified
            ? 'E-postadressen er allerede bekreftet.'
            : `Vi har sendt en e-post til ${result.email} med en lenke for å bekrefte adressen. `
                + 'Adressen byttes når lenken er fulgt.'}
    </p></Form.Text>}</Result>
</>)

type PropTypes = {
    companyUser: CompanyUserFiltered,
    /** The list of the company's users, which is where to go when this one is removed. */
    usersHref: AppHref,
    /** The company user viewing, if one is. This company user gives their password to change their email. */
    viewerId: number | undefined,
}

/** The forms for changing a company user. */
export default function CompanyUserSettings({ companyUser, usersHref, viewerId }: PropTypes) {
    const ownership = { companyId: companyUser.companyId, companyUserId: companyUser.id }

    return (
        <>
            <Form.Form
                submitter={Submitter.bind(UpdateCompanyUserSubmitter, {
                    params: { id: companyUser.id },
                    authorizerData: ownership,
                })}
                defaultValues={{ firstname: companyUser.firstname, lastname: companyUser.lastname }}
                title="Navn"
                refreshOnSuccess
                submitText="Lagre"
            />
            {companyUser.active && (
                <Form.Form
                    submitter={Submitter.bind(SendPasswordLinkSubmitter, {
                        params: { id: companyUser.id },
                        authorizerData: ownership,
                    })}
                    title="Innlogging"
                    submitText="Send lenke for å velge passord"
                />
            )}
            <Form.Form
                submitter={Submitter.bind(ChangeEmailSubmitter, {
                    params: { id: companyUser.id, changedByCompanyUserId: viewerId },
                    authorizerData: { ...ownership, callerCompanyUserId: viewerId },
                })}
                props={{ isSelf: viewerId === companyUser.id }}
                defaultValues={{ email: companyUser.email }}
                title="E-post"
                submitText="Bytt e-post"
            />
            <Form.Form
                submitter={Submitter.bind(UpdateCompanyUserRoleSubmitter, {
                    params: { id: companyUser.id },
                    authorizerData: ownership,
                })}
                defaultValues={{ admin: companyUser.admin, active: companyUser.active }}
                title="Rolle"
                refreshOnSuccess
                submitText="Lagre rolle"
            />
            <Form.Form
                submitter={Submitter.bind(DestroyCompanyUserSubmitter, {
                    params: { id: companyUser.id },
                    authorizerData: ownership,
                })}
                navigateWith={usersHref}
                submitText="Fjern bruker"
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: `Vil du fjerne ${companyUser.firstname} ${companyUser.lastname}?`,
                }}
            />
        </>
    )
}
