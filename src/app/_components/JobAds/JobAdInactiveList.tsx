'use client'
import JobAd from './JobAd'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    config: JobAdPagesConfig
}

export default function JobAdInactiveList({ config }: PropTypes) {
    return (
        <main className="row-list">
            <EndlessScroll
                loadingInfoClassName="text-base-content/80"
                pagingContext={JobAdInactivePaging.Context}
                renderer={jobAd => (
                    <JobAd jobAd={jobAd} config={config} />
                )} />
        </main>
    )
}
