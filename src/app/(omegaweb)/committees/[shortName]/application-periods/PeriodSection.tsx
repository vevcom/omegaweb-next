import SiteLink from '@/components/SiteLink/SiteLink'
import { displayDate } from '@/lib/dates/displayDate'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import type { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'

export type CommitteeParticipationPeriodType =
    Awaited<ReturnType<typeof committeeParticipationOperations.readAll>>[number]


export function PeriodSection({ period, shortName }: { period: CommitteeParticipationPeriodType, shortName: string }) {
    const { applicationPeriods } = committeeRoutes.committee({ shortName })
    return (
        <tr className={period.isOpen ? `
            font-bold
            [&_td]:bg-success/20
            [&_a]:text-inherit [&_a]:underline
        ` : ''}>
            <td>
                <SiteLink to={applicationPeriods.participation({ id: period.participationId })}>
                    {period.name}
                </SiteLink>
            </td>
            <td>{displayDate(period.startDate)}</td>
            <td>{displayDate(period.endDate)}</td>
            <td>{displayDate(period.endPriorityDate)}</td>
            <td>{period.applicationCount}</td>
        </tr>
    )
}
