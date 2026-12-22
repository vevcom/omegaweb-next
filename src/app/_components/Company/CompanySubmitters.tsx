'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { companySponsorTierDetails, companySponsorTierOptions } from '@/services/careers/companies/constants'
import type { AppHref } from '@/lib/sites/href'

export const CreateCompanySubmitter = Submitter.fromCapability({
    capability: companyCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="description" label="Beskrivelse" />
</>)

export const UpdateCompanyNameSubmitter = Submitter.fromCapability({
    capability: companyCapabilities.updateName,
}, ({ Field }) => <Field kind="string" name="name" label="Navn" />)

export const UpdateCompanySubmitter = Submitter.fromCapability({
    capability: companyCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="website" label="Nettside" />
</>)

export const UpdateCompanyLogoSubmitter = Submitter.fromCapability({
    capability: companyCapabilities.updateLogo,
}, ({ Field }) => <Field kind="file" name="imageFile" label="Logo" />)

export const UpdateCompanySponsorTierSubmitter = Submitter.fromCapability({
    capability: companyCapabilities.updateSponsorTier,
}, ({ Field }) => <>
    <Field kind="select" name="sponsorTier" label="Samarbeidsgrad" options={companySponsorTierOptions} />
    <Form.Text>
        <p>
            {companySponsorTierDetails.MAIN.label} kan kun én bedrift ha om gangen.
            Gir du plassen videre, blir bedriften som hadde den
            til {companySponsorTierDetails.SPONSOR.label.toLowerCase()}.
        </p>
    </Form.Text>
</>)

export const DestroyCompanySubmitter = Submitter.fromCapability({
    capability: companyCapabilities.destroy,
    navigateOnSuccess: (saved, to: AppHref | null) => to,
})
