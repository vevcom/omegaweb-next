'use client'
import JobAd from './JobAd'
import { Paging } from '@/components/Paging/Paging'
import { JobAdInactivePaging } from '@/contexts/paging/JobAdInactivePaging'
import type { Mount } from '@/lib/routes/routes'

type PropTypes = {
    mount: Mount
}

export default function JobAdInactiveList({ mount }: PropTypes) {
    return (
        <main className="row-list">
            <Paging.EndlessScroll
                loadingInfoClassName="text-base-content/80"
                paging={JobAdInactivePaging}
                renderer={jobAd => (
                    <JobAd jobAd={jobAd} mount={mount} />
                )} />
        </main>
    )
}
