import { PeriodSection } from './PeriodSection'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import {
    committeeParticipationServerCapabilities,
} from '@/capabilities/applications/committeeParticipation/serverCapabilities'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import Table from '@/components/Table/Table'
import { serverPage } from '@/app/ServerPage'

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
            <Table>
                <thead>
                    <tr>
                        <th>Navn</th>
                        <th>Startdato</th>
                        <th>Sluttdato</th>
                        <th>Frist for omprioritering</th>
                        <th>Søknadstall</th>
                    </tr>
                </thead>
                <tbody>
                    {data.committeePeriodes.map(period => (
                        <PeriodSection shortName={data.shortName} key={period.participationId} period={period} />
                    ))}
                </tbody>
            </Table>
        )
    },
})

export default page
export { generateMetadata }
