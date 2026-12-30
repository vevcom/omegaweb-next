import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOfLink } from '@/lib/routes/link'
import type { ReactNode } from 'react'
import type { Link } from '@/lib/routes/link'
import type { AppHref } from '@/lib/sites/href'

/**
 * A link in one cell of a table row that stretches over the whole row, so the row is clickable
 * while the table stays valid HTML. The row must be `relative`.
 */
export default function RowLink({ href, children }: { href: Link | AppHref, children: ReactNode }) {
    return <SiteLink href={hrefOfLink(href)} className="
        no-underline text-inherit
        after:absolute after:inset-0
    ">
        {children}
    </SiteLink>
}
