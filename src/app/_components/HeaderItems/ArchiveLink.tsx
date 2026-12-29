import HeaderItemLink from './HeaderItemLink'
import { texts } from './texts'
import { faArchive } from '@fortawesome/free-solid-svg-icons'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    href: AppHref
}

/** A header item link to a page's archive. */
export default function ArchiveLink({ href }: PropTypes) {
    return <HeaderItemLink href={href} label={texts.archive} icon={faArchive} />
}
