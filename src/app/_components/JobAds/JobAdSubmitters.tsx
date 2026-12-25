'use client'
import { jobAdKinds } from './JobAdKinds'
import JobAdDeadlineFields from './JobAdDeadlineFields'
import { Submitter } from '@/components/Submitter/Submitter'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { jobAdOptions } from '@/services/careers/jobAds/constants'
import { jobAdPageKit } from '@/pageKits/jobAds/kit'
import type { Mount } from '@/lib/routes/routes'

const createJobAdConfig = { capability: jobAdCapabilities.create, kinds: jobAdKinds }

export type JobAdField = Submitter.BodyOf<typeof createJobAdConfig>['members']['Field']

export const CreateJobAdSubmitter = Submitter.fromCapability(createJobAdConfig, ({ Field, Show }) => <>
    <Field kind="string" name="articleName" label="Tittel" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <JobAdDeadlineFields members={{ Field, Show }} />
</>)

export const UpdateJobAdSubmitter = Submitter.fromCapability({
    capability: jobAdCapabilities.update,
    kinds: jobAdKinds,
    navigateOnSuccess: (saved, mount: Mount, jobAd) => jobAdPageKit.routes({ mount }).jobAd(jobAd).href,
}, ({ Field, Show }) => <>
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="string" name="location" label="Sted" />
    <Field kind="selectedCompany" name="companyId" label="Bedrift" />
    <Field kind="select" name="type" label="Type" options={jobAdOptions} />
    <JobAdDeadlineFields members={{ Field, Show }} />
    <Field kind="boolean" name="archived" label="Arkivert" slider />
</>)

export const DestroyJobAdSubmitter = Submitter.fromCapability({
    capability: jobAdCapabilities.destroy,
    navigateOnSuccess: (saved, mount: Mount) => jobAdPageKit.routes({ mount }).list.href,
})
