import { jobAdLinks } from '@/pageKits/jobAds/links'
import Image from '@/components/Image/Image'
import SponsorBadge from '@/components/Company/SponsorBadge'
import { osloDateTime } from '@/lib/dates/oslo'
import { jobAdDeadlineKind, jobAdType } from '@/services/careers/jobAds/constants'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { JobAdStatistics } from '@/prisma-generated-pn-types'
import type { SimpleJobAd } from '@/services/careers/jobAds/types'
import type { JobAdPagesConfig } from '@/pageKits/jobAds/config'

type PropTypes = {
    jobAd: SimpleJobAd
    /** The job ad pages the row links into, which differ between Omega's site and the career site. */
    config: JobAdPagesConfig
    /** Given only to those who may read them. */
    statistics?: JobAdStatistics
}

const months = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des']

export default function JobAd({ jobAd, config, statistics }: PropTypes) {
    const image = jobAd.coverImage ?? jobAd.companyLogo
    const deadline = jobAd.deadlineKind === 'DATE' && jobAd.applicationDeadline
        ? osloDateTime(jobAd.applicationDeadline)
        : null
    const inactiveMark = !jobAd.active && (
        <span className="bg-error text-error-content px-2 rounded-inner font-medium">Inaktiv</span>
    )

    return (
        <SiteLink
            href={jobAdLinks(config).jobAd(jobAd)}
            className={statistics ? `
                list-row
                @max-[480px]:h-auto! @max-[480px]:min-h-[calc(12*var(--gap))] @max-[480px]:py-1
            ` : 'list-row'}
            data-job-ad-id={jobAd.id}
        >
            <div className={jobAd.coverImage ? 'list-row-thumb' : `
                list-row-thumb list-row-thumb-contain
                [&_img]:p-2
                tone-light:[&_img]:invert tone-light:[&_img]:hue-rotate-180
            `}>
                {image && (
                    <Image
                        disableLinkingToLicense
                        creditPlacement="top"
                        width={200}
                        image={image}
                    />
                )}
            </div>

            <div className="list-row-lead">
                {deadline ? <>
                    <b>{deadline.day}</b>
                    <span>{months[deadline.month - 1]}</span>
                </> : (
                    <span className="text-s text-base-content/80 normal-case text-center">
                        {jobAdDeadlineKind[jobAd.deadlineKind].label}
                    </span>
                )}
            </div>

            <div className="list-row-main">
                <h2>{jobAd.articleName}</h2>
                {(inactiveMark || jobAd.location) && (
                    // The place is last, since it is the one that may be cut off.
                    <p className="list-row-details">{inactiveMark} {jobAd.location}</p>
                )}
                <p>
                    <SponsorBadge
                        sponsorTier={jobAd.companySponsorTier}
                        iconOnly
                        className="align-middle mr-1.5"
                    />
                    {jobAd.companyName} — {jobAdType[jobAd.type].label}
                </p>
                {statistics && (
                    <p className="
                        whitespace-normal!
                        [&>span]:whitespace-nowrap
                    ">
                        <span>Vist {statistics.shown} ·</span>{' '}
                        <span>Åpnet {statistics.opened} ·</span>{' '}
                        <span>Søk-klikk {statistics.applyClicked}</span>
                    </p>
                )}
            </div>

            <div className="list-row-meta">
                {jobAd.location && <span>{jobAd.location}</span>}
                {inactiveMark}
            </div>
        </SiteLink>
    )
}
