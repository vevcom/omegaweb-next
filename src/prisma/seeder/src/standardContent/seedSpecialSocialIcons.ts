import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { SpecialSocialIcons } from '@/prisma-generated-pn/enums'
import type { SocialLinks } from '@/services/socialIcons/types'

const seedSpecialSocialIconsConfig: Record<SpecialSocialIcons, Partial<SocialLinks>> = {
    FRONTPAGE_FOOTER: {
        x: 'https://twitter.com/OmegaVevcom',
        facebook: 'https://www.facebook.com/SctOmegaBroderskab/',
        instagram: 'https://www.instagram.com/sctomega/',
    },
}

/** Gives the special social icons their first links. Those there are already are the site's own to change. */
export const seedSpecialSocialIcons = defineSeedOperation(async prisma => {
    await Promise.all(Object.values(SpecialSocialIcons).map(special => prisma.socialIcons.upsert({
        where: { special },
        create: { special, ...seedSpecialSocialIconsConfig[special] },
        update: {},
    })))
})
