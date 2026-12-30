'use client'
import { jobAdKinds } from './JobAdKinds'
import { Submitter } from '@/components/Submitter/Submitter'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { jobAdOptions } from '@/services/careers/jobAds/constants'
import { jobAdPageKit } from '@/pageKits/jobAds/kit'
import type { Mount } from '@/lib/routes/routes'

export const CreateJobAdSubmitter = Submitter.fromCapability({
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

export const UpdateJobAdSubmitter = Submitter.fromCapability({
    capability: jobAdCapabilities.update,
    kinds: jobAdKinds,
    navigateOnSuccess: (saved, mount: Mount, jobAd) => jobAdPageKit.routes({ mount }).jobAd(jobAd).href,
}, ({ Field }) => <>
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <Field kind="date" name="applicationDeadline" label="Søknadsfrist" includeTime required />
    <Field kind="boolean" name="active" label="Aktiv" slider />
    <Field kind="boolean" name="rollingDueDate" label="Løpende" slider />
</>)

export const DestroyJobAdSubmitter = Submitter.fromCapability({
    capability: jobAdCapabilities.destroy,
    navigateOnSuccess: (saved, mount: Mount) => jobAdPageKit.routes({ mount }).list.href,
})
