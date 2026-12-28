import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { SpecialSocialIcons } from '@/prisma-generated-pn/enums'
import type { SocialInputs } from '@/services/socialIcons/types'

const seedSpecialSocialIconsConfig: Record<SpecialSocialIcons, Partial<SocialInputs>> = {
    FRONTPAGE_FOOTER: {
        x: 'OmegaVevcom',
        facebook: 'SctOmegaBroderskab',
        instagram: 'sctomega',
    },
    CAREER_FOOTER: {
        facebook: 'https://www.facebook.com/ContactorNTNU/',
        instagram: 'https://www.instagram.com/contactorntnu/',
        linkedin: 'https://www.linkedin.com/company/contactor-ntnu/',
    },
}

/** Gives the special social icons their first inputs. Those there are already are the site's own to change. */
export const seedSpecialSocialIcons = defineSeedOperation(async prisma => {
    await Promise.all(Object.values(SpecialSocialIcons).map(special => prisma.socialIcons.upsert({
        where: { special },
        create: { special, ...seedSpecialSocialIconsConfig[special] },
        update: {},
    })))
})
