'use client'
import JobAd from './JobAd'
import useJobAdStatistics from './useJobAdStatistics'
import { Paging } from '@/components/Paging/Paging'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import type { Mount } from '@/lib/routes/routes'

type PropTypes = {
    mount: Mount
}

export default function JobAdInactiveList({ mount }: PropTypes) {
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
                        mount={mount}
                        statistics={statistics.find(({ jobAdId }) => jobAdId === jobAd.id)}
                    />
                )} />
        </main>
    )
}
