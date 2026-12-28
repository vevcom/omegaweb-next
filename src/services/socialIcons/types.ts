import type { SocialIcons } from '@/prisma-generated-pn-types'

export type SocialPlatform = Exclude<keyof SocialIcons, 'id' | 'special' | OwnerColumn>

/** What is stored of an owner for each platform, such as a username, or null where it has none. */
export type SocialInputs = Pick<SocialIcons, SocialPlatform>

/** The social icons of an owner as a read gives them: the links to show, and the inputs to edit. */
export type OwnedSocialIcons = {
    /** Only of the platforms the owner has, in the order they are shown. */
    links: { platform: SocialPlatform, name: string, link: string }[],
    inputs: SocialInputs,
}

/** Whose the icons are, by the column that points at them. */
export type SocialIconsOwner = { [Column in OwnerColumn]: Record<Column, number> }[OwnerColumn]

type OwnerColumn = 'userId' | 'committeeId' | 'interestGroupId' | 'companyId'
