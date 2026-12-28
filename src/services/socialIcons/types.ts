import type { SocialIcons } from '@/prisma-generated-pn-types'

export type SocialPlatform = Exclude<keyof SocialIcons, 'id' | 'special'>

/** The address an owner has on each platform, or null where it has none. */
export type SocialLinks = Pick<SocialIcons, SocialPlatform>
