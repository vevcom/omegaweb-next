import { revueRoutes } from '@/app/(revue)/routes'
import SiteNotFound from '@/components/SiteNotFound/SiteNotFound'

export default function RevueNotFound() {
    return <SiteNotFound frontpage={revueRoutes.frontpage.href} />
}
