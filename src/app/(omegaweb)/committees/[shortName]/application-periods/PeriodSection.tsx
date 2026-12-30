import SiteLink from '@/components/SiteLink/SiteLink'
import { displayDate } from '@/lib/dates/displayDate'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'

export type CommitteeParticipationPeriodType =
    Awaited<ReturnType<typeof committeeParticipationOperations.readAll>>[number]


export function PeriodSection({ period, shortName }: { period: CommitteeParticipationPeriodType, shortName: string }) {
    return (
        <tr className={period.isOpen ? `
            font-bold
            [&_td]:bg-success/20
            [&_a]:text-inherit [&_a]:underline
        ` : ''}>
            <td>
                <SiteLink
                    href={omegaLinks.committeePage({ shortName }, `application-periods/${period.participationId}`)}
                >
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
