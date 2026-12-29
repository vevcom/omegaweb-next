'use client'
import JobAd from './JobAd'
import useJobAdStatistics from './useJobAdStatistics'
import { Paging } from '@/components/Paging/Paging'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    config: JobAdPagesConfig
}

export default function JobAdInactiveList({ config }: PropTypes) {
    const statistics = useJobAdStatistics(Paging.useRows(JobAdInactivePaging))
    return (
        <main className="row-list">
            <Paging.EndlessScroll
                loadingInfoClassName="text-base-content/80"
                paging={JobAdInactivePaging}
                emptyText="Ingen jobbannonser å vise."
                renderer={jobAd => (
                    <JobAd
                        key={jobAd.id}
                        jobAd={jobAd}
                        config={config}
                        statistics={statistics.find(({ jobAdId }) => jobAdId === jobAd.id)}
                    />
                )} />
        </main>
    )
}
