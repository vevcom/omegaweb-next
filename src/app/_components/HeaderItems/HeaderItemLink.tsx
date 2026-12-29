import { usePickText } from '#pickText'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { LanguageText } from '@/lib/languages'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    href: AppHref,
    label: LanguageText,
    icon: IconDefinition,
    /** Shows only the icon, in a square this many pixels wide, with the label as the accessible name. */
    iconOnlyScale?: number,
}

/**
 * A header item that links to another page, styled to match the pill buttons from
 * HeaderItemPopUp (e.g. AddHeaderItemPopUp's "Ny" button), or their icon-only squares.
 */
export default function HeaderItemLink({ href, label, icon, iconOnlyScale }: PropTypes) {
    const shownLabel = usePickText()(label)

    if (iconOnlyScale) {
        const iconScale = Math.round(iconOnlyScale * 0.55)
        return (
            <SiteLink
                href={href}
                aria-label={shownLabel}
                title={shownLabel}
                className="
                    grid place-items-center rounded-inner bg-base-300 text-base-content no-underline
                    transition-[background-color,color] duration-300
                    hover:bg-base-300 hover:text-base-content hover:no-underline
                "
                style={{ width: iconOnlyScale, height: iconOnlyScale }}
            >
                <FontAwesomeIcon icon={icon} style={{ width: iconScale, height: iconScale }} />
            </SiteLink>
        )
    }

    return (
        <SiteLink href={href} className="header-pill-link pr-3.5 pl-5">
            <span>{shownLabel}</span>
            <FontAwesomeIcon icon={icon} />
        </SiteLink>
    )
}
