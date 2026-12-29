import SiteLink from '@/components/SiteLink/SiteLink'
import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { signInHref } from '@/pageKits/auth/flowHrefs'

type PropTypes = {
    isLoggedIn: boolean
}

/**
 * Renders an invisible link over the avatar button: to the user's own
 * profile page when logged in, or to /login when logged out. The profile
 * page already exposes settings, Omega-ID, account and logout, so there's
 * no need to duplicate those behind a popup here.
 */
export default function UserNavigation({ isLoggedIn }: PropTypes) {
    const href = isLoggedIn ? userRoutes.user({ username: 'me' }).href : signInHref(omegaAuthPages)

    return <SiteLink className="
        opacity-0 w-full h-full absolute top-0 left-0
        hover:cursor-pointer
    " href={href} aria-label={isLoggedIn ? 'Profil' : 'Logg inn'} />
}
