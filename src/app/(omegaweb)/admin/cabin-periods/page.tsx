import PageStateWrapper from './PageStateWrapper'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'
import { serverPage, withFallback } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('cabin-periods', session)
        // The nav item is shown to one who may read either, so each is read for one who may.
        const [releasePeriods, pricePeriods, currentReleasePeriod] = await Promise.all([
            withFallback(cabinReleasePeriodOperations.readMany({}), null, ['UNAUTHORIZED']),
            withFallback(cabinPricePeriodOperations.readMany({}), null, ['UNAUTHORIZED']),
            withFallback(cabinReleasePeriodOperations.getCurrentReleasePeriod({}), null, ['UNAUTHORIZED']),
        ])
        return { releasePeriods, pricePeriods, currentReleasePeriod }
    },
    metadata: () => ({ title: 'Heutteperioder' }),
    render: ({ data }) => (
        <PageWrapper>
            <PageStateWrapper
                releasePeriods={data.releasePeriods}
                pricePeriods={data.pricePeriods}
                currentReleasePeriod={data.currentReleasePeriod}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
