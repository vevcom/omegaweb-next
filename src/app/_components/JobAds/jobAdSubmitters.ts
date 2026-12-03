'use client'
import { jobAdKinds } from './JobAdKinds'
import { Form } from '@/components/Form/Declared/Form'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { jobAdLinks } from '@/pageKits/jobAds/links'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

export const {
    Submitter: CreateJobAdSubmitter,
    Field: CreateJobAdField,
    Allowed: CreateJobAdAllowed,
} = Form.Submitter({
    capability: jobAdCapabilities.create,
    kinds: jobAdKinds,
})

export const { Submitter: UpdateJobAdSubmitter, Field: UpdateJobAdField, Editable: UpdateJobAdEditable } = Form.Submitter({
    capability: jobAdCapabilities.update,
    kinds: jobAdKinds,
    navigateOnSuccess: (saved, config: JobAdPagesConfig, jobAd) => jobAdLinks(config).jobAd(jobAd),
})

export const { Submitter: DestroyJobAdSubmitter } = Form.Submitter({
    capability: jobAdCapabilities.destroy,
    navigateOnSuccess: (saved, config: JobAdPagesConfig) => jobAdLinks(config).list(),
})
