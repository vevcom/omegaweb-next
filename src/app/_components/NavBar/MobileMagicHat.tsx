'use client'

import useActiveNavHref from '@/hooks/useActiveNavHref'
import { useSession } from '@/auth/session/useSession'
import { omegaAuthRoutes } from '@/app/(omegaweb)/(auth)/routes'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import type { ReactNode } from 'react'

/** The mobile nav bar's profile button, highlighted on the login, logout and own profile pages. */
export default function MobileMagicHat({ children }: { children: ReactNode }) {
    const session = useSession()
    const user = session.loading ? null : session.session.user
    const active = useActiveNavHref([
        omegaAuthRoutes.loginForm.href,
        omegaAuthRoutes.logout.href,
        ...(user ? [userRoutes.user(user).href] : []),
    ]) !== undefined

    return <div className={`
        relative
        ${active ? '[--magic-hat-tint:var(--color-primary)]' : ''}
    `}>{children}</div>
}
