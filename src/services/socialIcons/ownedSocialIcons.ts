import '@ow-server-only'
import { forEachSocialPlatform, socialPlatforms } from './constants'
import type { OwnedSocialIcons, SocialInputs } from './types'

/** Makes the links of an owner from its row, or none where it has no row. */
export function ownedSocialIcons(row: SocialInputs | null): OwnedSocialIcons {
    const inputs = row ?? forEachSocialPlatform(() => null)
    return {
        links: Object.values(socialPlatforms).flatMap(({ field, name, input, link }) => {
            const stored = inputs[field]
            return stored !== null && input.test(stored) ? [{ platform: field, name, link: link(stored) }] : []
        }),
        inputs,
    }
}
