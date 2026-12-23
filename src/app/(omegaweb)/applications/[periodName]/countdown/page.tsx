import Countdown from './Countdown'
import { applicationPeriodServerCapabilities } from '@/capabilities/applications/periods/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ periodName: string }>) =>
        applicationPeriodServerCapabilities.read({
            params: {
                name: decodeURIComponent(params.periodName)
            }
        }),
    render: ({ data: period }) => (
        <div className="block w-screen h-screen">
            <Countdown period={period} />
        </div>
    ),
})

export default page
export { generateMetadata }
