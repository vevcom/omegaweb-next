import { usePickText } from '#pickText'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import type { LanguageText } from '@/lib/languages'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    href: AppHref,
    label: LanguageText,
}

export default function BackLink({ href, label }: PropTypes) {
    const pickText = usePickText()

    return (
        <SiteLink href={href} className="
            header-pill-link pr-5 pl-3.5
            [&_span]:overflow-hidden [&_span]:text-ellipsis
        ">
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>{pickText(label)}</span>
        </SiteLink>
    )
}
