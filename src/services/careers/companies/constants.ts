import { CompanySponsorTier } from '@/prisma-generated-pn-types'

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
