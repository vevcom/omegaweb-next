import { groupLib } from '@/services/groups/lib'
import { displayDate } from '@/lib/dates/displayDate'
import SiteLink from '@/components/SiteLink/SiteLink'
import { lockerRoutes } from '@/app/(omegaweb)/lockers/routes'
import { userLib } from '@/services/users/lib'
import type { LockerWithReservation } from '@/services/lockers/types'

export const lockerRowClassName = `
    flex items-center gap-2 bg-base-200 py-3 px-4 text-inherit no-underline transition-[background-color] duration-300
    [&>span]:min-w-0 [&>span]:overflow-hidden [&>span]:text-ellipsis [&>span]:whitespace-nowrap
`

export const lockerColumnClassName = {
    id: 'flex-[0_0_calc(7*var(--gap))]',
    location: 'flex-1',
    user: 'flex-1',
    group: `
        flex-1
        max-mobile:hidden
    `,
    end: `
        flex-[0_0_calc(14*var(--gap))]
        max-mobile:hidden
    `,
}

type PropTypes = {
    locker: LockerWithReservation
}

export default function LockerRow({ locker }: PropTypes) {
    const reservation = locker.LockerReservation[0]
    const groupName = reservation?.group ? groupLib.inferNameIfValid(reservation.group) ?? '' : ''
    const endDateText = reservation ? endDateOf(reservation.endDate) : ''

    return (
        <SiteLink
            to={lockerRoutes.locker(locker)}
            className={`
                ${lockerRowClassName}
                even:bg-[color-mix(in_srgb,var(--color-base-200),white_3%)]
                hover:bg-base-300 hover:no-underline
            `}
            role="row"
        >
            <span className={lockerColumnClassName.id} role="cell">{locker.id}</span>
            <span className={lockerColumnClassName.location} role="cell">{locker.building} {locker.floor}. etasje</span>
            <span className={`
                ${lockerColumnClassName.user}
                ${reservation ? '' : 'text-base-content/80'}
            `} role="cell">
                {reservation ? userLib.fullName(reservation.user) : 'Ledig'}
            </span>
            <span className={lockerColumnClassName.group} role="cell">{groupName}</span>
            <span className={lockerColumnClassName.end} role="cell">{endDateText}</span>
        </SiteLink>
    )
}

function endDateOf(endDate: Date | null): string {
    return endDate ? displayDate(endDate, false) : 'Ubestemt'
}
