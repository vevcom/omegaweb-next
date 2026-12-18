import type { ExpandedImage } from '@/services/images/subservice/types'
import type { Company } from '@/prisma-generated-pn-types'

export type CompanyExpanded = Company & {
    logoImage: ExpandedImage | null
}

export type SponsorCompany = Pick<Company, 'id' | 'name' | 'website' | 'sponsorTier'> & {
    logoImage: ExpandedImage | null
}
