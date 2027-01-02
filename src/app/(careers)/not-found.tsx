import { careerRoutes } from '@/app/(careers)/routes'
import SiteNotFound from '@/components/SiteNotFound/SiteNotFound'

export default function CareersNotFound() {
    return (
        <SiteNotFound
            frontpage={careerRoutes.frontpage.href}
            headingClassName="text-careers-navy"
            linkClassName="text-careers-accent-dark font-semibold"
        />
    )
}
