'use client'
import JobAd from './JobAd'
import { Paging } from '@/components/Paging/Paging'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    config: JobAdPagesConfig
}

export default function JobAdInactiveList({ config }: PropTypes) {
    return (
        <main className="row-list">
            <Paging.EndlessScroll
                loadingInfoClassName="text-base-content/80"
                paging={JobAdInactivePaging}
                renderer={jobAd => (
                    <JobAd jobAd={jobAd} config={config} />
                )} />
        </main>
    )
}
