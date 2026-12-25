import type { CompanyExpanded } from '@/services/careers/companies/types'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { CmsLink, CompanySponsorTier, JobAd } from '@/prisma-generated-pn-types'
import type { ExpandedImage } from '@/services/images/subservice/types'

/** What may be read of a job ad by everyone who may read it, see `withActive`. */
type ReadableJobAd = Omit<JobAd, 'lastActiveDay'> & { active: boolean }

export type ExpandedJobAd = ReadableJobAd & {
    article: ExpandedArticle,
    company: CompanyExpanded,
    applyLink: CmsLink,
}

/*
* This type is used to represent a job ad with a coverImage and companyName
* Used for displaying job ads in a list (read many methods)
*/
export type SimpleJobAd = ReadableJobAd & {
    coverImage: ExpandedImage | null
    companyLogo: ExpandedImage | null
    companyName: string,
    companySponsorTier: CompanySponsorTier,
}
