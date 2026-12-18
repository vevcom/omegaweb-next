'use client'
import CompanyChooser from './CompanyChooser'
import { DestroyJobAdSubmitter, UpdateJobAdField, UpdateJobAdSubmitter } from './jobAdSubmitters'
import { CompanyPagingContext } from '@/contexts/paging/CompanyPaging'
import { jobAdOptions } from '@/services/careers/jobAds/constants'
import useEditMode from '@/hooks/useEditMode'
import useAuthorizer from '@/hooks/useAuthorizer'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'
import { useContext, type ReactNode } from 'react'
import type { ExpandedJobAd } from '@/services/careers/jobAds/types'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    jobAd: ExpandedJobAd
    config: JobAdPagesConfig
    children?: ReactNode
}

/**
 * This component renders children if editmode is off and news admin tools if editmode is on
 * pass it not: id of jobad to make sure not to display that jobad
 * @param jobAd - the jobad to edit
 * @param children - children to render if editmode is off
 */
const columnClassName = `
    flex flex-col gap-2 min-h-0 min-w-0
    mobile:max-h-[calc(80vh-6*var(--gap))]
`
const headingClassName = 'text-s font-medium uppercase tracking-[0.06em] text-base-content/80 shrink-0'

export default function EditJobAd({ jobAd, config, children }: PropTypes) {
    const canEdit = useEditMode({ capability: jobAdCapabilities.update })
    const canDestroy = useAuthorizer({ capability: jobAdCapabilities.destroy }).authorized
    const companyPagingCtx = useContext(CompanyPagingContext)
    if (!canEdit) return children
    if (!companyPagingCtx) {
        throw new Error('CompanySelectionContext eller companyPaging er ikke definert')
    }

    return (
        <div
            className="
                shrink-0 max-h-[80vh] grid gap-6 p-6 my-4 mx-[min(4rem,4vw)] rounded-round bg-base-200 text-base-content
                mobile:grid-cols-[minmax(240px,320px)_1fr] mobile:items-start
                max-mobile:grid-cols-1 max-mobile:mx-2 max-mobile:max-h-none
            "
        >
            <div className={columnClassName}>
                <h3 className={headingClassName}>Annonse</h3>
                <div className="
                    flex-1 min-h-0 overflow-y-auto pr-2
                    [&_form]:m-0!
                ">
                    <UpdateJobAdSubmitter
                        params={{ id: jobAd.id }}
                        defaultValues={{
                            description: jobAd.description || '',
                            location: jobAd.location || '',
                            companyId: jobAd.companyId,
                            type: jobAd.type,
                            applicationDeadline: jobAd.applicationDeadline ?? undefined,
                            active: jobAd.active,
                            rollingDueDate: jobAd.rollingDueDate,
                        }}
                        navigateWith={config}
                        submitText="Oppdater"
                    >
                        <UpdateJobAdField kind="text" name="description" label="Beskrivelse" />
                        <UpdateJobAdField kind="string" name="location" label="Sted" />
                        <UpdateJobAdField kind="selectedCompany" name="companyId" label="Bedrift" />
                        <UpdateJobAdField kind="select" name="type" label="Type" options={jobAdOptions} />
                        <UpdateJobAdField kind="date" name="applicationDeadline" label="Søknadsfrist" includeTime required />
                        <UpdateJobAdField kind="boolean" name="active" label="Aktiv" slider />
                        <UpdateJobAdField kind="boolean" name="rollingDueDate" label="Løpende" slider />
                    </UpdateJobAdSubmitter>
                    {canDestroy && (
                        <div className="mt-4 pt-4 border-t border-base-300">
                            <DestroyJobAdSubmitter
                                params={{ id: jobAd.id }}
                                navigateWith={config}
                                submitText="Slett annonse"
                                confirmation={{
                                    confirm: true,
                                    text: 'Er du sikker på at du vil slette denne annonsen? ' +
                                    'Dette kan ikke angres. Vi anbefaler å sette annonsen ' +
                                    'til inaktiv i stedet.'
                                }}
                                submitColor="error"
                            />
                        </div>
                    )}
                </div>
            </div>
            <div className={columnClassName}>
                <h3 className={headingClassName}>Arbeidsgiver</h3>
                <CompanyChooser className="
                    flex-1 min-h-0
                    max-mobile:max-h-[50vh]
                " />
            </div>
        </div>
    )
}
