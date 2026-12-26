import CountShownJobAds from './CountShownJobAds'
import JobAd from './JobAd'
import type { SimpleJobAd } from '@/services/careers/jobAds/types'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    jobAds: SimpleJobAd[]
    config: JobAdPagesConfig
}

export default function CurrentJobAds({ jobAds, config }: PropTypes) {
    return (
        jobAds.length ? (
            <CountShownJobAds>
                {jobAds.map(jobAd =>
                    <JobAd jobAd={jobAd} config={config} key={jobAd.id} />
                )}
            </CountShownJobAds>
        ) : (
            <i>Det er for tiden ingen jobbannonser</i>
        )
    )
}
