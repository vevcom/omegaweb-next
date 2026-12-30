import PageStateWrapper from './PageStateWrapper'
import PricePeriodForm from './PricePeriodForm'
import ReleasePeriodForm from './ReleasePeriodForm'
import { CreatePricePeriodSubmitter, CreateReleasePeriodSubmitter } from './CabinPeriodSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import { cabinPricePeriodServerCapabilities } from '@/capabilities/cabin/pricePeriod/serverCapabilities'
import { cabinReleasePeriodServerCapabilities } from '@/capabilities/cabin/releasePeriod/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage, withFallback } from '@/app/ServerPage'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.cabinPeriods,
    operation: async ({ session }) => {
        await authorizeAdminPage('cabin-periods', session)
        // The nav item is shown to one who may make a period of either kind, so each is read for one who may.
        const [releasePeriods, pricePeriods, currentReleasePeriod] = await Promise.all([
            withFallback(cabinReleasePeriodServerCapabilities.readMany({}), null, ['UNAUTHORIZED']),
            withFallback(cabinPricePeriodServerCapabilities.readMany({}), null, ['UNAUTHORIZED']),
            withFallback(cabinReleasePeriodServerCapabilities.getCurrentReleasePeriod({}), null, ['UNAUTHORIZED']),
        ])
        return { releasePeriods, pricePeriods, currentReleasePeriod }
    },
    metadata: () => ({ title: 'Heutteperioder' }),
    render: ({ data }) => (
        <PageWrapper createItem={<>
            <Form.Allowed submitter={CreateReleasePeriodSubmitter}>
                <AddHeaderItemPopUp popUpKey="CreateNewReleasePeriod" label="Nytt slipp">
                    <ReleasePeriodForm closePopUpOnSuccess="CreateNewReleasePeriod" />
                </AddHeaderItemPopUp>
            </Form.Allowed>
            <Form.Allowed submitter={CreatePricePeriodSubmitter}>
                <AddHeaderItemPopUp popUpKey="CreateNewPricePeriod" label="Ny prisperiode">
                    <PricePeriodForm closePopUpOnSuccess="CreateNewPricePeriod" />
                </AddHeaderItemPopUp>
            </Form.Allowed>
        </>}>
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
