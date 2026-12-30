'use client'
import useDomainContext from '@/hooks/useDomainContext'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { ReactNode } from 'react'

type PropTypes = {
    config: AuthPagesConfig,
    className?: string,
    children?: ReactNode,
}

/** The login of a site in its navigation, coming back to the page it sits on. */
export default function LoginLink({ config, className, children = 'Logg inn' }: PropTypes) {
    const { path } = useDomainContext()
    return <SiteLink href={signInHref(config, { callbackUrl: path })} className={className}>{children}</SiteLink>
}
