'use client'
import JobAd from './JobAd'
import useJobAdStatistics from './useJobAdStatistics'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import { useContext } from 'react'
import type { SimpleJobAd } from '@/services/careers/jobAds/types'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    config: JobAdPagesConfig
}

const noJobAds: SimpleJobAd[] = []

export default function JobAdInactiveList({ config }: PropTypes) {
    const statistics = useJobAdStatistics(useContext(JobAdInactivePaging.Context)?.state.data ?? noJobAds)
    return (
        <main className="row-list">
            <EndlessScroll
                loadingInfoClassName="text-base-content/80"
                pagingContext={JobAdInactivePaging.Context}
                renderer={jobAd => (
                    <JobAd
                        jobAd={jobAd}
                        config={config}
                        statistics={statistics.find(({ jobAdId }) => jobAdId === jobAd.id)}
                    />
                )} />
        </main>
    )
}
