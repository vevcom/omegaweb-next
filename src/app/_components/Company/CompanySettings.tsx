'use client'
import {
    DestroyCompanySubmitter,
    UpdateCompanyLogoSubmitter,
    UpdateCompanyNameSubmitter,
    UpdateCompanySponsorTierSubmitter,
    UpdateCompanySubmitter,
} from './CompanySubmitters'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SocialIconsEditor from '@/components/SocialIcons/SocialIconsEditor'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { AppHref } from '@/lib/sites/href'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { SocialInputs } from '@/services/socialIcons/types'
import type { Company } from '@/prisma-generated-pn-types'

type PropTypes = {
    company: Company,
    /** The inputs of the social icons, which a list of companies does not read. Without them there is no form for them. */
    socialInputs?: SocialInputs,
    /** The pop-up the forms are shown in, which is closed when one of them is saved. */
    closePopUpOnSuccess?: PopUpKeyType,
    /** Where to go when the company is deleted, for a page that only exists while the company does. */
    navigateOnDestroy?: AppHref,
}

/**
 * The forms for managing a company: its name, details, logo, social icons, sponsor tier and removal. Each form is
 * only shown to a user its authorizer lets through, so nothing is rendered for one who may do none of it.
 */
export default function CompanySettings({ company, socialInputs, closePopUpOnSuccess, navigateOnDestroy }: PropTypes) {
    const params = { id: company.id }
    const authorizerData = { companyId: company.id }

    return (
        <>
            <Form.Form
                submitter={Submitter.bind(UpdateCompanyNameSubmitter, { params })}
                title="Navn"
                submitText="Lagre"
                defaultValues={{ name: company.name }}
                refreshOnSuccess
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
            <Form.Form
                submitter={Submitter.bind(UpdateCompanySubmitter, { params, authorizerData })}
                title="Rediger bedrift"
                submitText="Lagre"
                defaultValues={{ description: company.description, website: company.website ?? '' }}
                refreshOnSuccess
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
            <Form.Form
                submitter={Submitter.bind(UpdateCompanyLogoSubmitter, { params, authorizerData })}
                title="Logo"
                submitText="Last opp logo"
                refreshOnSuccess
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
            {socialInputs && (
                <SocialIconsEditor
                    inputs={socialInputs}
                    capability={ClientCapabilities.bind(
                        ClientCapabilities.under(companyClientCapabilities, 'updateSocialIcons'),
                        { implementationParams: authorizerData, authorizerData },
                    )}
                    standing
                />
            )}
            <Form.Form
                submitter={Submitter.bind(UpdateCompanySponsorTierSubmitter, { params })}
                title="Plassering i listene"
                submitText="Lagre plassering"
                defaultValues={{ sponsorTier: company.sponsorTier }}
                refreshOnSuccess
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
            <Form.Form
                submitter={Submitter.bind(DestroyCompanySubmitter, { params })}
                navigateWith={navigateOnDestroy ?? null}
                submitText="Slett"
                submitColor="error"
                confirmation={
                    'Er du sikker på at du vil slette denne bedriften? '
                    + 'Brukerne som logger inn for den, slettes også.'
                }
                refreshOnSuccess={!navigateOnDestroy}
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
        </>
    )
}
