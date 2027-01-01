import { revueRoutes } from '@/app/(revue)/routes'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'

export default function AllRevuesLink() {
    return (
        <SiteLink to={revueRoutes.frontpage} className="
            self-start inline-flex items-center gap-2 text-m
            [&_svg]:size-[0.85em]!
        ">
            <FontAwesomeIcon icon={faArrowLeft} />
            Alle revyer
        </SiteLink>
    )
}
