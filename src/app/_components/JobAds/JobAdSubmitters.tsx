'use client'
import { jobAdKinds } from './JobAdKinds'
import { Form } from '@/components/Form/Declared/BoundForm'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { jobAdOptions } from '@/services/careers/jobAds/constants'
import { jobAdLinks } from '@/pageKits/jobAds/links'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

export const CreateJobAdSubmitter = Form.Submitter({
    capability: jobAdCapabilities.create,
    kinds: jobAdKinds,
}, ({ Field }) => <>
    <Field kind="string" name="articleName" label="Tittel" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <Field kind="date" name="applicationDeadline" label="Søknadsfrist" includeTime />
    <Field kind="boolean" name="rollingDueDate" label="Løpende" slider />
</>)

export const UpdateJobAdSubmitter = Form.Submitter({
    capability: jobAdCapabilities.update,
    kinds: jobAdKinds,
    navigateOnSuccess: (saved, config: JobAdPagesConfig, jobAd) => jobAdLinks(config).jobAd(jobAd),
}, ({ Field }) => <>
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <Field kind="date" name="applicationDeadline" label="Søknadsfrist" includeTime required />
    <Field kind="boolean" name="active" label="Aktiv" slider />
    <Field kind="boolean" name="rollingDueDate" label="Løpende" slider />
</>)

export const DestroyJobAdSubmitter = Form.Submitter({
    capability: jobAdCapabilities.destroy,
    navigateOnSuccess: (saved, config: JobAdPagesConfig) => jobAdLinks(config).list(),
})
