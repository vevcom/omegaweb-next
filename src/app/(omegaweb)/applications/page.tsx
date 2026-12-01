import CreateUpdateApplicationPeriodForm from './CreateUpdateApplicationPeriodForm'
import { applicationPeriodOperations } from '@/services/applications/periods/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Date from '@/components/Date/Date'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'

const { page, generateMetadata } = serverPage({
    operation: async () => {
        const [periods, committees] = await Promise.all([
            applicationPeriodOperations.readAll({}),
            committeeOperations.readAll({}),
        ])
        return { periods, committees }
    },
    capabilities: () => ({
        canCreatePeriod: { capability: applicationPeriodCapabilities.create },
    }),
    metadata: () => ({ title: 'Søknadsperioder' }),
    render: ({ data, capabilities }) => (
        <PageWrapper headerItem={
            capabilities.canCreatePeriod.authorized && (
                <AddHeaderItemPopUp popUpKey="addApplicationPeriod">
                    <CreateUpdateApplicationPeriodForm
                        committees={data.committees}
                        closePopUpOnSuccess="addApplicationPeriod"
                    />
                </AddHeaderItemPopUp>
            )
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
                        <SiteLink href={appHref(`/applications/${encodeURIComponent(period.name)}`)}>
                            {period.name}
                        </SiteLink>
                        <Date date={period.endDate} includeTime />
                    </li>
                ))}
            </ol>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
