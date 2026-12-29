'use client'
import useAllowed from '@/hooks/capabilities/useAllowed'
import { reportClientCapabilities } from '@/capabilities/report/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { reportRoutes } from '@/app/(omegaweb)/report/routes'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faShieldHeart } from '@fortawesome/free-solid-svg-icons'

export default function ReportButton() {
    const allowed = useAllowed({ read: ClientCapabilities.under(reportClientCapabilities, 'read') })

    if (!allowed.read.authorized) return <></>

    return (
        <div className="cursor-pointer">
            <SiteLink
                to={reportRoutes.page}
                className="group flex items-center justify-center size-12"
                aria-label="Varsling"
            >
                <FontAwesomeIcon
                    className="
                        size-5! text-base-content transition-colors duration-300
                        group-hover:text-primary
                    "
                    icon={faShieldHeart}
                />
            </SiteLink>
        </div>

    )
}
