'use client'
import ButtonLink from '@/components/UI/ButtonLink'
import CompanyList from '@/components/Company/CompanyList'
import { Paging } from '@/components/Paging/Paging'
import TextInput from '@/components/UI/TextInput'
import { CompanyPaging } from '@/contexts/paging/CompanyPaging'
import { companyRoutes } from '@/app/(careers)/career/companies/routes'
import type { ChangeEvent } from 'react'

type PropTypes = {
    className?: string
}

export default function CompanyChooser({ className }: PropTypes) {
    const { setDetails } = Paging.useDetails(CompanyPaging)

    const handleNameFilter = (e: ChangeEvent<HTMLInputElement>) => {
        setDetails({ name: e.target.value })
    }

    return (
        <div className={`
            flex flex-col min-h-0 gap-4 [--company-card-min:150px]
            ${className ?? ''}
        `}>
            <div className="flex flex-row flex-wrap items-center justify-between gap-2 shrink-0">
                <TextInput
                    className="flex-[1_1_12em] max-w-[20em] mt-0!"
                    label="Søk etter navn"
                    name="name"
                    onChange={handleNameFilter}
                />
                <ButtonLink to={companyRoutes.list} color="neutral" className="m-0 whitespace-nowrap">
                    Administrer bedrifter
                </ButtonLink>
            </div>
            <div className="
                flex-1 min-h-0 overflow-y-auto pr-2
                [&>div]:mt-0!
            ">
                <CompanyList disableEditing serverRenderedData={[]} />
            </div>
        </div>
    )
}
