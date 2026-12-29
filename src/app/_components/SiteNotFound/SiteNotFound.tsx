import SiteLink from '@/components/SiteLink/SiteLink'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    frontpage: AppHref,
    headingClassName?: string,
    linkClassName?: string,
}

/** The 404 page of a site whose own navigation stands around it, with a way back to its front page. */
export default function SiteNotFound({ frontpage, headingClassName = '', linkClassName }: PropTypes) {
    return (
        <div className="flex flex-col items-center gap-4 py-24 text-center">
            <h1 className={`
                text-xxl
                ${headingClassName}
            `}>404</h1>
            <p>Fant ikke siden du lette etter.</p>
            <SiteLink href={frontpage} className={linkClassName}>Til forsiden</SiteLink>
        </div>
    )
}
