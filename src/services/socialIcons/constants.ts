import {
    faFacebookSquare,
    faGithub,
    faInstagram,
    faLinkedin,
    faXTwitter,
} from '@fortawesome/free-brands-svg-icons'
import type { IconDefinition } from '@fortawesome/free-brands-svg-icons'
import type { SocialLinks, SocialPlatform } from './types'

export const socialLinkMaxLength = 200

/** The platforms in the order their icons are shown. A link is taken only when its host is one of the platform's. */
export const socialPlatforms = {
    x: {
        platform: 'x',
        name: 'X',
        icon: faXTwitter,
        hosts: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'],
    },
    facebook: {
        platform: 'facebook',
        name: 'Facebook',
        icon: faFacebookSquare,
        hosts: ['facebook.com', 'www.facebook.com', 'm.facebook.com'],
    },
    instagram: {
        platform: 'instagram',
        name: 'Instagram',
        icon: faInstagram,
        hosts: ['instagram.com', 'www.instagram.com'],
    },
    linkedin: {
        platform: 'linkedin',
        name: 'LinkedIn',
        icon: faLinkedin,
        hosts: ['linkedin.com', 'www.linkedin.com', 'no.linkedin.com'],
    },
    github: {
        platform: 'github',
        name: 'GitHub',
        icon: faGithub,
        hosts: ['github.com', 'www.github.com'],
    },
} as const satisfies { [Platform in SocialPlatform]: SocialPlatformDefinition<Platform> }

export const noSocialLinks: SocialLinks = {
    x: null,
    facebook: null,
    instagram: null,
    linkedin: null,
    github: null,
}

type SocialPlatformDefinition<Platform> = {
    platform: Platform,
    name: string,
    icon: IconDefinition,
    /** The first is the one a user is told of. */
    hosts: readonly [string, ...string[]],
}
