'use client'
import { companyListRenderer } from './CompanyListRenderer'
import { CompanyPaging } from '@/contexts/paging/CompanyPaging'
import { Paging } from '@/components/Paging/Paging'
import type { ReactNode } from 'react'

type PropTypes = {
    serverRenderedData: ReactNode,
    disableEditing?: boolean,
}

export default function CompanyList({ serverRenderedData, disableEditing }: PropTypes) {
    return (
        <div className="
            mt-6 grid grid-cols-[repeat(auto-fill,minmax(var(--company-card-min,200px),1fr))] items-stretch gap-6 w-full
        ">
            {serverRenderedData}
            <Paging.EndlessScroll
                paging={CompanyPaging}
                emptyText="Ingen bedrifter å vise."
                loadingInfoClassName="col-span-full"
                renderer={companyListRenderer({ disableEditing })}
            />
        </div>
    )
}
