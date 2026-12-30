'use client'
import FollowedLinkBar from './FollowedLinkBar'
import useDomainContext from '@/hooks/useDomainContext'
import { isAppWidePath } from '@/lib/sites/context'
import Link from 'next/link'
import type { AppHref, ExternalHref } from '@/lib/sites/href'
import type { ServedOn } from '@/lib/sites/context'
import type { ComponentProps } from 'react'

export type HrefLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & {
    href: AppHref | ExternalHref,
    /** Go by the main domain of the page's site even from a domain that serves it: the explicit way over to another site. */
    toMainDomainServingSite?: boolean,
    /** What the page linked to says of itself, so the link goes straight to the domain serving it. */
    servedOn?: ServedOn,
}

/** The props of `next/link` that are its router's alone and mean nothing on an anchor. */
const ROUTER_PROPS = ['prefetch', 'replace', 'scroll', 'shallow', 'passHref', 'legacyBehavior', 'onNavigate']

/** What SiteLink renders, which has the whole of what it is. Only SiteLink renders it. */
export default function HrefLink({ href, toMainDomainServingSite, servedOn, children, ...props }: HrefLinkProps) {
    const context = useDomainContext()
    const resolved = context.resolveHref(href, { toMainDomainServingSite, servedOn })
    if (isAppWidePath(resolved)) {
        const anchorProps = Object.fromEntries(Object.entries(props).filter(([name]) => !ROUTER_PROPS.includes(name)))
        return <a href={resolved} {...anchorProps}>{children}</a>
    }
    return (
        <Link href={resolved} {...props}>
            {children}
            <FollowedLinkBar />
        </Link>
    )
}
