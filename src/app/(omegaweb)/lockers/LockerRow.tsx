import { texts } from './texts'
import { usePickText } from '#pickText'
import { inferGroupNameIfValid } from '@/lib/groups/inferGroupName'
import { displayDate } from '@/lib/dates/displayDate'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import type { LanguageText } from '@/lib/languages'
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
    const pickText = usePickText()
    const reservation = locker.LockerReservation[0]
    const groupName = reservation?.group ? inferGroupNameIfValid(reservation.group) ?? '' : ''
    const endDateText = reservation ? endDateOf(reservation.endDate) : ''

    return (
        <SiteLink
            href={appHref(`/lockers/${locker.id}`)}
            className={`
                ${lockerRowClassName}
                even:bg-[color-mix(in_srgb,var(--color-base-200),white_3%)]
                hover:bg-base-300 hover:no-underline
            `}
            role="row"
        >
            <span className={lockerColumnClassName.id} role="cell">{locker.id}</span>
            <span className={lockerColumnClassName.location} role="cell">
                {locker.building} {pickText(texts.onFloor(locker.floor))}
            </span>
            <span className={`
                ${lockerColumnClassName.user}
                ${reservation ? '' : 'text-base-content/80'}
            `} role="cell">
                {reservation ? `${reservation.user.firstname} ${reservation.user.lastname}` : pickText(texts.free)}
            </span>
            <span className={lockerColumnClassName.group} role="cell">{groupName}</span>
            <span className={lockerColumnClassName.end} role="cell">{pickText(endDateText)}</span>
        </SiteLink>
    )
}

function endDateOf(endDate: Date | null): LanguageText {
    return endDate ? displayDate(endDate, false) : texts.indefinite
}
