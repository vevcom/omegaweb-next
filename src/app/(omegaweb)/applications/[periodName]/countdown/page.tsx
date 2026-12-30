import Countdown from './Countdown'
import { applicationPeriodServerCapabilities } from '@/capabilities/applications/periods/serverCapabilities'
import { applicationRoutes } from '@/app/(omegaweb)/applications/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: applicationRoutes.period.countdown,
    operation: ({ params }) => applicationPeriodServerCapabilities.read({ params: { name: params.periodName } }),
    render: ({ data: period }) => (
        <div className="block w-screen h-screen">
            <Countdown period={period} />
        </div>
    ),
})

export default page
export { generateMetadata }
