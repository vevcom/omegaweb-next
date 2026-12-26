import { defineLinks } from '@/lib/sites/defineLinks'
import { appHref } from '@/lib/sites/href'
import { formatVevenUri } from '@/lib/urlEncoding'
import type { AppHref } from '@/lib/sites/href'
import type { JobAdPagesConfig } from './config'

export type JobAdLinks = {
    list: () => AppHref,
    archive: () => AppHref,
    jobAd: (jobAd: { articleName: string, id: number }) => AppHref,
    /** The page of an ad of which only the id is known. */
    jobAdOfId: (id: number) => AppHref,
    /** Counts the click and goes on to the ad's apply link. */
    applyTo: (id: number) => AppHref,
}

export const jobAdLinks = defineLinks<JobAdPagesConfig, JobAdLinks>(href => ({
    list: () => href(),
    archive: () => href('/archive'),
    jobAd: jobAd => href(`/${formatVevenUri(jobAd.articleName, jobAd.id)}`),
    jobAdOfId: id => href(`/${id}`),
    applyTo: id => appHref(`/api/job-ads/${id}/apply`),
}))
