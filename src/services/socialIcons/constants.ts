import {
    faFacebookSquare,
    faGithub,
    faInstagram,
    faLinkedin,
    faStrava,
    faXTwitter,
} from '@fortawesome/free-brands-svg-icons'
import type { IconDefinition } from '@fortawesome/free-brands-svg-icons'
import type { SocialPlatform } from './types'

/** What a user may write in a field. An address may hold much more than the input, such as who shared it. */
export const writtenSocialInputMaxLength = 2000

/** The platforms in the order their icons are shown. All else that lists the platforms is made from this. */
export const socialPlatforms: { [Field in SocialPlatform]: SocialPlatformConfig<Field> } = {
    x: {
        field: 'x',
        name: 'X',
        icon: faXTwitter,
        input: /^\w{1,15}$/,
        example: 'olanordmann',
        link: input => `https://x.com/${input}`,
        otherHosts: ['twitter.com', 'mobile.twitter.com'],
    },
    facebook: {
        field: 'facebook',
        name: 'Facebook',
        icon: faFacebookSquare,
        input: /^(?!.*\.php$|photo$|watch$)((groups|p)\/|people\/[\wÀ-ž][\wÀ-ž.-]{0,99}\/(?=\d+$))?[\wÀ-ž][\wÀ-ž.-]{0,99}$/i,
        example: 'ola.nordmann',
        // A profile without a name is known by its number.
        link: input => (/^\d+$/.test(input)
            ? `https://www.facebook.com/profile.php?id=${input}`
            : `https://www.facebook.com/${input}`),
        otherHosts: ['m.facebook.com'],
    },
    instagram: {
        field: 'instagram',
        name: 'Instagram',
        icon: faInstagram,
        input: /^\w[\w.]{0,29}$/,
        example: 'olanordmann',
        link: input => `https://www.instagram.com/${input}`,
    },
    linkedin: {
        field: 'linkedin',
        name: 'LinkedIn',
        icon: faLinkedin,
        input: /^(in|company|school|showcase)\/[\wÀ-ž][\wÀ-ž.&-]{0,99}$/,
        example: 'in/ola-nordmann',
        link: input => `https://www.linkedin.com/${input}`,
        otherHosts: ['no.linkedin.com'],
    },
    github: {
        field: 'github',
        name: 'GitHub',
        icon: faGithub,
        input: /^[a-z\d][\w-]{0,38}$/i,
        example: 'olanordmann',
        link: input => `https://github.com/${input}`,
    },
    strava: {
        field: 'strava',
        name: 'Strava',
        icon: faStrava,
        input: /^(athletes|clubs)\/\w[\w-]{0,99}$/,
        example: 'athletes/123456',
        link: input => `https://www.strava.com/${input}`,
    },
}

/** What `valueOf` gives for each platform, by its column. */
export function forEachSocialPlatform<Value>(
    valueOf: (platform: SocialPlatformConfig) => Value,
): Record<SocialPlatform, Value>
// The signature above gives the types, which a copy made with Object.fromEntries cannot.
export function forEachSocialPlatform(valueOf: (platform: SocialPlatformConfig) => unknown): object {
    return Object.fromEntries(Object.values(socialPlatforms).map(platform => [platform.field, valueOf(platform)]))
}

/** What a read selects of the row, to give to `ownedSocialIcons`. */
export const socialInputsSelection = forEachSocialPlatform(() => true as const)

export type SocialPlatformConfig<Field extends SocialPlatform = SocialPlatform> = {
    /** The column of `SocialIcons` that holds the input. */
    field: Field,
    name: string,
    icon: IconDefinition,
    /**
     * All of what may be stored. It says which kind of page it is where the platform has several, as `in/` and
     * `company/`, and admits no character that ends a path.
     */
    input: RegExp,
    /** An input as the user is shown it. */
    example: string,
    link: (input: string) => string,
    /** Hosts, besides that of the link, whose addresses a user may paste. None is written with `www.`. */
    otherHosts?: readonly string[],
}
