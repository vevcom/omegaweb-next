'use client'
import { DestroyJobAdSubmitter, UpdateJobAdSubmitter } from './JobAdSubmitters'
import CompanyChooser from '@/components/Company/CompanyChooser'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { CompanyPaging } from '@/contexts/paging/CompanyPaging'
import { useContext, type ReactNode } from 'react'
import type { ExpandedJobAd } from '@/services/careers/jobAds/types'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    jobAd: ExpandedJobAd
    /** Null also for one who may not edit the ad, who is never told it. */
    lastActiveDay: Date | null
    config: JobAdPagesConfig
    children?: ReactNode
}

const columnClassName = `
    flex flex-col gap-2 min-h-0 min-w-0
    mobile:max-h-[calc(80vh-6*var(--gap))]
`
const headingClassName = 'text-s font-medium uppercase tracking-[0.06em] text-base-content/80 shrink-0'

/**
 * The job ad's admin tools in edit mode, to the job ads' admins, whose authorizer every tool has, and the
 * children otherwise.
 * @param jobAd - the jobad to edit
 * @param children - children to render if editmode is off
 */
export default function EditJobAd({ jobAd, lastActiveDay, config, children }: PropTypes) {
    return <Form.Editable submitter={UpdateJobAdSubmitter} fallback={children}>
        <JobAdAdminTools jobAd={jobAd} lastActiveDay={lastActiveDay} config={config} />
    </Form.Editable>
}

function JobAdAdminTools({ jobAd, lastActiveDay, config }: Omit<PropTypes, 'children'>) {
    const companyPagingCtx = useContext(CompanyPaging.Context)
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
                    <Form.Form
                        submitter={Submitter.bind(UpdateJobAdSubmitter, { params: { id: jobAd.id } })}
                        defaultValues={{
                            description: jobAd.description || '',
                            location: jobAd.location || '',
                            companyId: jobAd.companyId,
                            type: jobAd.type,
                            applyLink: jobAd.applyLink ?? '',
                            deadlineKind: jobAd.deadlineKind,
                            applicationDeadline: jobAd.applicationDeadline ?? undefined,
                            lastActiveDay: lastActiveDay ?? undefined,
                            archived: jobAd.archived,
                        }}
                        navigateWith={config}
                        submitText="Oppdater"
                    />
                    <div className="mt-4 pt-4 border-t border-base-300">
                        <Form.Form
                            submitter={Submitter.bind(DestroyJobAdSubmitter, { params: { id: jobAd.id } })}
                            navigateWith={config}
                            submitText="Slett annonse"
                            confirmation={{
                                confirm: true,
                                text: 'Er du sikker på at du vil slette denne annonsen? ' +
                                'Dette kan ikke angres. Vi anbefaler å arkivere annonsen i stedet.'
                            }}
                            submitColor="error"
                        />
                    </div>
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
