'use client'
import useDomainContext from '@/hooks/useDomainContext'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { AuthPages } from '@/pageKits/auth/config'
import type { ReactNode } from 'react'

type PropTypes = {
    pages: AuthPages,
    className?: string,
    children?: ReactNode,
}

/** The login of a site in its navigation, coming back to the page it sits on. */
export default function LoginLink({ pages, className, children = 'Logg inn' }: PropTypes) {
    const { path } = useDomainContext()
    return <SiteLink href={signInHref(pages, { callbackUrl: path })} className={className}>{children}</SiteLink>
}
