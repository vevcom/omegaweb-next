'use client'
import {
    DestroyCompanySubmitter,
    UpdateCompanyLogoSubmitter,
    UpdateCompanyNameSubmitter,
    UpdateCompanySponsorTierSubmitter,
    UpdateCompanySubmitter,
} from './CompanySubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { AppHref } from '@/lib/sites/href'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { Company } from '@/prisma-generated-pn-types'

type PropTypes = {
    company: Company,
    /** The pop-up the forms are shown in, which is closed when one of them is saved. */
    closePopUpOnSuccess?: PopUpKeyType,
    /** Where to go when the company is deleted, for a page that only exists while the company does. */
    navigateOnDestroy?: AppHref,
}

/**
 * The forms for managing a company: its name, details, logo, sponsor tier and removal. Each form is
 * only shown to a user its rule lets through, so nothing is rendered for one who may do none of it.
 */
export default function CompanySettings({ company, closePopUpOnSuccess, navigateOnDestroy }: PropTypes) {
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
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil slette denne bedriften?'
                }}
                refreshOnSuccess={!navigateOnDestroy}
                closePopUpOnSuccess={closePopUpOnSuccess}
            />
        </>
    )
}
