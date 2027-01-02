import CountShownJobAds from './CountShownJobAds'
import JobAd from './JobAd'
import type { SimpleJobAd } from '@/services/careers/jobAds/types'
import type { Mount } from '@/lib/routes/routes'

type PropTypes = {
    jobAds: SimpleJobAd[]
    mount: Mount
}

export default function CurrentJobAds({ jobAds, mount }: PropTypes) {
    return (
        jobAds.length ? (
            <CountShownJobAds>
                {jobAds.map(jobAd =>
                    <JobAd jobAd={jobAd} mount={mount} key={jobAd.id} />
                )}
            </CountShownJobAds>
        ) : (
            <i>Det er for tiden ingen jobbannonser</i>
        )
    )
}
