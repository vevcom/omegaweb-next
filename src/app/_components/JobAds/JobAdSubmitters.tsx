'use client'
import { jobAdKinds } from './JobAdKinds'
import JobAdDeadlineFields from './JobAdDeadlineFields'
import { Submitter } from '@/components/Submitter/Submitter'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { jobAdOptions } from '@/services/careers/jobAds/constants'
import { jobAdLinks } from '@/pageKits/jobAds/links'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

const createJobAdConfig = { capability: jobAdCapabilities.create, kinds: jobAdKinds }

export type JobAdField = Submitter.BodyOf<typeof createJobAdConfig>['members']['Field']

export const CreateJobAdSubmitter = Submitter.fromCapability(createJobAdConfig, ({ Field, Show }) => <>
    <Field kind="string" name="articleName" label="Tittel" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <Field kind="string" name="applyLink" label="Søknadslenke (https://…)" />
    <JobAdDeadlineFields members={{ Field, Show }} />
</>)

export const UpdateJobAdSubmitter = Submitter.fromCapability({
    capability: jobAdCapabilities.update,
    kinds: jobAdKinds,
    navigateOnSuccess: (saved, config: JobAdPagesConfig, jobAd) => jobAdLinks(config).jobAd(jobAd),
}, ({ Field, Show }) => <>
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <Field kind="string" name="applyLink" label="Søknadslenke (https://…)" />
    <JobAdDeadlineFields members={{ Field, Show }} />
    <Field kind="boolean" name="archived" label="Arkivert" slider />
</>)

export const DestroyJobAdSubmitter = Submitter.fromCapability({
    capability: jobAdCapabilities.destroy,
    navigateOnSuccess: (saved, config: JobAdPagesConfig) => jobAdLinks(config).list(),
})
