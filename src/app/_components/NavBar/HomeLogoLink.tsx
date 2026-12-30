'use client'
import { useNavMenu } from '@/contexts/NavMenu'
import SiteLink from '@/components/SiteLink/SiteLink'
import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export default function HomeLogoLink({ className, children }: { className?: string, children: ReactNode }) {
    const pathname = usePathname()
    const { setIsOpen } = useNavMenu()

    return (
        <SiteLink
            className={className}
            to={omegaRoutes.frontpage}
            aria-label={pathname === '/' ? 'Åpne meny' : 'Gå til hjemmesiden'}
            onClick={event => {
                if (pathname !== '/') return
                event.preventDefault()
                setIsOpen(true)
            }}
        >
            {children}
        </SiteLink>
    )
}
