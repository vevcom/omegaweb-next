import { PeriodSection } from './PeriodSection'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import {
    committeeParticipationServerCapabilities,
} from '@/capabilities/applications/committeeParticipation/serverCapabilities'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { serverPage } from '@/app/ServerPage'

const tableEntryClassName = 'border-2 border-[hsla(0,0%,70%,0.507)] p-[1em]'

const { page, generateMetadata } = serverPage({
    route: committeeRoutes.committee.applicationPeriods,
    operation: async ({ params }) => {
        const committee = await getCommittee(params.shortName)
        const committeePeriodes = await committeeParticipationServerCapabilities.readAll({
            params: { committeeId: committee.id },
        })
        return {
            shortName: committee.shortName,
            committeePeriodes: [...committeePeriodes].sort(
                (periodOne, periodTwo) => periodTwo.startDate.getTime() - periodOne.startDate.getTime()
            ),
        }
    },
    render: ({ data }) => {
        if (data.committeePeriodes.length === 0) { return 'Fant ingen søknadsperioder' }

        return (
            <div className="relative overflow-x-auto">
                <table className="border-2 border-[hsla(0,0%,70%,0.507)] border-collapse text-center round">
                    <thead>
                        <tr>
                            <th className={tableEntryClassName}>Navn</th>
                            <th className={tableEntryClassName}>Startdato</th>
                            <th className={tableEntryClassName}>Sluttdato</th>
                            <th className={tableEntryClassName}>Frist for omprioritering</th>
                            <th className={tableEntryClassName}>Søknadstall</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.committeePeriodes.map((period, index) => (
                            <PeriodSection shortName={data.shortName} key={index} period={period}></PeriodSection>
                        ))
                        }
                    </tbody>
                </table>
            </div>
        )
    },
})

export default page
export { generateMetadata }
