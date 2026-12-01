'use client'
import {
    DestroyCompanyUserSubmitter,
    UpdateCompanyUserField,
    UpdateCompanyUserRoleField,
    UpdateCompanyUserRoleSubmitter,
    UpdateCompanyUserSubmitter,
} from '@/app/(careers)/career/companies/[nameAndId]/users/companyUserSubmitters'
import Form from '@/components/Form/Form'
import { Form as DeclaredForm } from '@/components/Form/Declared/Form'
import TextInput from '@/components/UI/TextInput'
import {
    registerNewCompanyUserEmailAction,
    sendCompanyUserPasswordLinkAction,
} from '@/services/careers/companies/users/auth/actions'
import { configureAction } from '@/services/configureAction'
import { useState } from 'react'
import type { CapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { AppHref } from '@/lib/sites/href'
import type { CompanyUserFiltered } from '@/services/careers/companies/users/types'

type PropTypes = {
    companyUser: CompanyUserFiltered,
    /**
     * Whether the viewer may send the password link and change the email, as the page worked it out.
     * Each of those forms is left out for one who may not.
     */
    capabilities: CapabilitiesJsObject<'canSendPasswordLink' | 'canChangeEmail'>,
    /** The list of the company's users, which is where to go when this one is removed. */
    usersHref: AppHref,
    /** The company user viewing, if one is. This company user gives their password to change their email. */
    viewerId: number | undefined,
}

/** The forms for changing a company user. */
export default function CompanyUserSettings({ companyUser, capabilities, usersHref, viewerId }: PropTypes) {
    const params = { params: { id: companyUser.id } }
    const ownership = { companyId: companyUser.companyId, companyUserId: companyUser.id }
    const isSelf = viewerId === companyUser.id
    const [sentTo, setSentTo] = useState<string | null>(null)
    const [emailFeedback, setEmailFeedback] = useState<string | null>(null)

    return (
        <>
            <UpdateCompanyUserSubmitter
                params={{ id: companyUser.id }}
                authorizerData={ownership}
                defaultValues={{ firstname: companyUser.firstname, lastname: companyUser.lastname }}
                title="Navn"
                refreshOnSuccess
                submitText="Lagre"
            >
                <UpdateCompanyUserField kind="string" name="firstname" label="Fornavn" />
                <UpdateCompanyUserField kind="string" name="lastname" label="Etternavn" />
            </UpdateCompanyUserSubmitter>
            {capabilities.canSendPasswordLink.authorized && companyUser.active && (
                <Form
                    title="Innlogging"
                    action={configureAction(sendCompanyUserPasswordLinkAction, params)}
                    successCallback={(email: string) => setSentTo(email)}
                    submitText="Send lenke for å velge passord"
                >
                    <p>
                        Brukeren får en e-post med en lenke for å velge passord. En ny bruker fikk en da de
                        ble registrert. Send en ny om den er utløpt, eller om passordet er glemt.
                    </p>
                    {sentTo && <p>Lenken er sendt til {sentTo}.</p>}
                </Form>
            )}
            {capabilities.canChangeEmail.authorized && (
                <Form
                    title="E-post"
                    action={configureAction(registerNewCompanyUserEmailAction, {
                        params: { id: companyUser.id, changedByCompanyUserId: viewerId },
                    })}
                    successCallback={(result: { verified: boolean, email: string }) => setEmailFeedback(result.verified
                        ? 'E-postadressen er allerede bekreftet.'
                        : `Vi har sendt en e-post til ${result.email} med en lenke for å bekrefte adressen. `
                            + 'Adressen byttes når lenken er fulgt.')}
                    submitText="Bytt e-post"
                >
                    <TextInput name="email" label="Ny e-post" defaultValue={companyUser.email} />
                    {isSelf && <TextInput name="currentPassword" type="password" label="Passordet ditt" />}
                    {emailFeedback && <p>{emailFeedback}</p>}
                </Form>
            )}
            <UpdateCompanyUserRoleSubmitter
                params={{ id: companyUser.id }}
                authorizerData={ownership}
                defaultValues={{ admin: companyUser.admin, active: companyUser.active }}
                title="Rolle"
                refreshOnSuccess
                submitText="Lagre rolle"
            >
                <UpdateCompanyUserRoleField kind="boolean" name="admin" label="Administrator for bedriften" />
                <UpdateCompanyUserRoleField kind="boolean" name="active" label="Aktiv" />
                <DeclaredForm.Text>
                    <p>
                        En administrator registrerer og endrer bedriftens brukere. En deaktivert bruker kan ikke
                        logge inn.
                    </p>
                </DeclaredForm.Text>
            </UpdateCompanyUserRoleSubmitter>
            <DestroyCompanyUserSubmitter
                params={{ id: companyUser.id }}
                authorizerData={ownership}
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
