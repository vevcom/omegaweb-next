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
            jobAds.map(jobAd =>
                <JobAd jobAd={jobAd} mount={mount} key={jobAd.id} />
            )
        ) : (
            <i>Det er for tiden ingen jobbannonser</i>
        )
    )
}
