import CreateUpdateApplicationPeriodForm from './CreateUpdateApplicationPeriodForm'
import { CreateApplicationPeriodSubmitter } from './ApplicationSubmitters'
import { Form } from '@/components/Form/Form'
import { applicationPeriodServerCapabilities } from '@/capabilities/applications/periods/serverCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { applicationRoutes } from '@/app/(omegaweb)/applications/routes'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import DateDisplay from '@/components/DateDisplay/DateDisplay'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'

const { page, generateMetadata } = serverPage({
    route: applicationRoutes.list,
    operation: async () => {
        const [periods, committees] = await Promise.all([
            applicationPeriodServerCapabilities.readAll({}),
            committeeServerCapabilities.readAll({}),
        ])
        return { periods, committees }
    },
    metadata: () => ({ title: 'Søknadsperioder' }),
    render: ({ data }) => (
        <PageWrapper headerItem={
            <Form.Allowed submitter={CreateApplicationPeriodSubmitter}>
                <AddHeaderItemPopUp popUpKey="addApplicationPeriod">
                    <CreateUpdateApplicationPeriodForm
                        committees={data.committees}
                        closePopUpOnSuccess="addApplicationPeriod"
                    />
                </AddHeaderItemPopUp>
            </Form.Allowed>
        }>
            <ol className="
                grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2 mt-2 p-0 list-none
                [&>li]:backdrop-blur-[30px] [&>li]:bg-base-200 [&>li]:p-2 [&>li]:rounded-[0.8em] [&>li]:flex
                [&>li]:flex-col [&>li]:gap-[0.5em]
                [&_a]:font-bold [&_a]:text-primary [&_a]:no-underline
                [&_time]:text-base-content [&_time]:text-s
            ">
                {data.periods.map((period) => (
                    <li key={period.name}>
                        <SiteLink to={applicationRoutes.period(period)}>
                            {period.name}
                        </SiteLink>
                        <DateDisplay date={period.endDate} includeTime />
                    </li>
                ))}
            </ol>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
