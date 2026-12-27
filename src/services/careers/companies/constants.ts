import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { CompanySponsorTier } from '@/prisma-generated-pn-types'
import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Company, Prisma } from '@/prisma-generated-pn-types'

export const logoIncluder = {
    logoImage: { include: expandedImageIncluder },
} as const satisfies Prisma.CompanyInclude

export const companySponsorTierDetails = {
    MAIN: {
        label: 'Hovedsamarbeidspartner',
        description: 'Ligger øverst i alle lister. Kun én bedrift kan ha denne plassen.',
    },
    SPONSOR: {
        label: 'Samarbeidspartner',
        description: 'Ligger over vanlige bedrifter, i vilkårlig rekkefølge seg imellom.',
    },
    NONE: {
        label: 'Vanlig bedrift',
        description: 'Ingen prioritering i listene.',
    },
} satisfies Record<CompanySponsorTier, { label: string, description: string }>

export const companySponsorTierOptions = Object.values(CompanySponsorTier).map(
    (tier): { value: CompanySponsorTier, label: string, key: string } => ({
        value: tier,
        label: companySponsorTierDetails[tier].label,
        key: tier,
    })
)

export const companySponsorOrdering = [
    { sponsorTier: 'asc' },
    { id: 'asc' },
] as const satisfies Prisma.CompanyOrderByWithRelationInput[]

export const companyPageOrder: SortKeys<
    Pick<Company, 'sponsorTier' | 'id'>,
    Prisma.CompanyWhereInput,
    Prisma.CompanyOrderByWithRelationInput
> = [
    { cursor: 'sponsorTier', column: sponsorTierColumn },
    { cursor: 'id', column: <At>(id: At) => ({ id }) },
]

export const sponsorSelection = {
    id: true,
    name: true,
    website: true,
    sponsorTier: true,
    logoImage: { include: expandedImageIncluder },
} as const satisfies Prisma.CompanySelect

/** Prisma has no `gt` or `lt` for an enum, so the tiers past one are named, in the order Postgres sorts them in. */
function sponsorTierColumn(direction: Prisma.SortOrder): Prisma.CompanyOrderByWithRelationInput
function sponsorTierColumn(
    value: CompanySponsorTier | { gt: CompanySponsorTier } | { lt: CompanySponsorTier }
): Prisma.CompanyWhereInput
function sponsorTierColumn(
    at: Prisma.SortOrder | CompanySponsorTier | { gt: CompanySponsorTier } | { lt: CompanySponsorTier }
): Prisma.CompanyOrderByWithRelationInput | Prisma.CompanyWhereInput {
    if (typeof at === 'string') return { sponsorTier: at }
    const tiers = Object.values(CompanySponsorTier)
    return {
        sponsorTier: { in: 'gt' in at ? tiers.slice(tiers.indexOf(at.gt) + 1) : tiers.slice(0, tiers.indexOf(at.lt)) },
    }
}
