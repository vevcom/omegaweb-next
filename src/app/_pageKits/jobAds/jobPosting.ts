import { firstTextOf } from '@/app/sharingMetadata'
import { osloDateTime } from '@/lib/dates/oslo'
import { sanitizeHtml } from '@/lib/html/sanitizeHtml'
import type { JobType } from '@/prisma-generated-pn-types'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { ExpandedJobAd } from '@/services/careers/jobAds/types'

const employmentTypes = {
    FULL_TIME: 'FULL_TIME',
    PART_TIME: 'PART_TIME',
    INTERNSHIP: 'INTERN',
    SUMMER_JOB: 'TEMPORARY',
    CONTRACT: 'CONTRACTOR',
    OTHER: 'OTHER',
} as const satisfies Record<JobType, string>

/**
 * A job ad as search engines read one, schema.org's JobPosting with the fields Google asks for, and of what the ad's
 * page shows alone, as it also asks. None for an ad that is not active, which it refuses, and none for one without
 * a text or a place, which it requires.
 */
export function jobPostingOf(jobAd: ExpandedJobAd) {
    const { active, article, company } = jobAd
    const location = jobAd.location?.trim()
    if (!active || !location || !firstTextOf(article)) return null
    return {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: article.name,
        description: htmlOf(article),
        datePosted: jobAd.createdAt.toISOString(),
        // The ad is active through the whole of the day.
        validThrough: jobAd.deadlineKind === 'DATE' && jobAd.applicationDeadline
            ? osloDateTime(jobAd.applicationDeadline).endOf('day').toISO()
            : undefined,
        employmentType: employmentTypes[jobAd.type],
        hiringOrganization: {
            '@type': 'Organization',
            name: company.name,
            sameAs: company.website || undefined,
        },
        // Google requires a country and an ad has only a place, so it is taken to be in Norway.
        jobLocation: {
            '@type': 'Place',
            address: { '@type': 'PostalAddress', addressLocality: location, addressCountry: 'NO' },
        },
        directApply: false,
    }
}

/** Json for a script element, which no text in it can end. */
export function scriptJson(value: object): string {
    return JSON.stringify(value).replaceAll('<', '\\u003c')
}

function htmlOf(article: ExpandedArticle): string {
    return article.articleSections
        .toSorted((sectionA, sectionB) => sectionA.order - sectionB.order)
        .map(section => sanitizeHtml(section.cmsParagraph?.contentHtml ?? ''))
        .filter(Boolean)
        .join('\n')
}
