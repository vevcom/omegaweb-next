import { jobAdPageKit } from '@/pageKits/jobAds/kit'
import Image from '@/components/Image/Image'
import SponsorBadge from '@/components/Company/SponsorBadge'
import { osloDateTime } from '@/lib/dates/oslo'
import { jobAdDeadlineKind, jobAdType } from '@/services/careers/jobAds/constants'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { SimpleJobAd } from '@/services/careers/jobAds/types'
import type { Mount } from '@/lib/routes/routes'

type PropTypes = {
    jobAd: SimpleJobAd
    /** Where the job ad pages the row links into stand, which differs between Omega's site and the career site. */
    mount: Mount
}

const months = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des']

export default function JobAd({ jobAd, mount }: PropTypes) {
    const image = jobAd.coverImage ?? jobAd.companyLogo
    const deadline = jobAd.deadlineKind === 'DATE' && jobAd.applicationDeadline
        ? osloDateTime(jobAd.applicationDeadline)
        : null

    return (
        <SiteLink
            to={jobAdPageKit.routes({ mount }).jobAd(jobAd)}
            className="list-row"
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
                <p>
                    <SponsorBadge
                        sponsorTier={jobAd.companySponsorTier}
                        iconOnly
                        className="align-middle mr-1.5"
                    />
                    {jobAd.companyName} — {jobAdType[jobAd.type].label}
                </p>
            </div>

            <div className="list-row-meta">
                {jobAd.location && <span>{jobAd.location}</span>}
                {!jobAd.active && (
                    <span className="bg-error text-error-content px-2 rounded-inner font-medium">Inaktiv</span>
                )}
            </div>
        </SiteLink>
    )
}
