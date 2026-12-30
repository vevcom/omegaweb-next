import SiteLink from '@/components/SiteLink/SiteLink'
import { displayDate } from '@/lib/dates/displayDate'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import type { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'

export type CommitteeParticipationPeriodType =
    Awaited<ReturnType<typeof committeeParticipationOperations.readAll>>[number]


export function PeriodSection({ period, shortName }: { period: CommitteeParticipationPeriodType, shortName: string }) {
    const { applicationPeriods } = committeeRoutes.committee({ shortName })
    const currentPeriodClassName = period.isOpen
        ? 'font-bold bg-[hsla(120,100%,70%,0.288)] [&_a]:text-inherit [&_a]:underline'
        : ''
    const entriesClassName = `
        border-2 border-[hsla(0,0%,70%,0.507)] p-[1em]
        ${currentPeriodClassName}
    `
    return (
        <tr>
            <td className={entriesClassName} >
                <SiteLink to={applicationPeriods.participation({ id: period.participationId })}>
                    {period.name}
                </SiteLink>
            </td>
            <td className={entriesClassName} >{displayDate(period.startDate)}</td>
            <td className={entriesClassName} >{displayDate(period.endDate)}</td>
            <td className={entriesClassName} >{displayDate(period.endPriorityDate)}</td>
            <td className={entriesClassName} >{period.applicationCount}</td>
        </tr>
    )
}
