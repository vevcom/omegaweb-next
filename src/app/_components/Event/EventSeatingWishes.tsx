'use client'
import { UpdateSeatingWishesField, UpdateSeatingWishesSubmitter } from './eventSeatingSubmitters'
import DateDisplay from '@/components/Date/Date'
import { sidesOf } from '@/services/events/seating/plan'
import { Fragment } from 'react'
import type { EventAccess } from '@/services/events/types'
import type { OwnSeating } from '@/services/events/seating/types'

/** What a guest sees of the seating: their table once it is published, and until then who they wish for. */
export default function EventSeatingWishes({ eventId, userId, access, seating }: {
    eventId: number,
    userId: number,
    access: EventAccess,
    seating: OwnSeating,
}) {
    const open = seating.wishesEnd !== null && new Date(seating.wishesEnd) > new Date()

    if (seating.table) {
        const { number, seats, ownSeat } = seating.table
        return <>
            <p className="m-0 text-l font-bold">Du sitter på bord {number}, plass {ownSeat + 1}</p>
            <div className="overflow-x-auto">
                <div className="flex flex-col gap-1 w-max text-s">
                    {sidesOf(seats.length).map((side, sideIndex) => <Fragment key={sideIndex}>
                        {sideIndex === 1 && <div aria-hidden className="h-2 rounded-inner bg-base-300" />}
                        <ul aria-label={`Side ${sideIndex + 1}`} className="
                            grid grid-flow-col auto-cols-[6rem] gap-1 m-0 p-0
                        ">
                            {side.map(seat => <li
                                key={seat}
                                aria-current={seat === ownSeat || undefined}
                                className={`
                                    list-none px-2 py-1 rounded-inner truncate
                                    ${seat === ownSeat ? 'bg-primary text-primary-content font-bold' : 'bg-base-200'}
                                    ${seats[seat] === null ? 'text-base-content/60' : ''}
                                `}
                            >
                                {seat === ownSeat ? 'Deg' : seats[seat] ?? 'Ledig'}
                            </li>)}
                        </ul>
                    </Fragment>)}
                </div>
            </div>
        </>
    }

    if (seating.published) {
        return <p className="m-0 text-base-content/80">Du har ikke fått et bord. Ta kontakt med arrangøren.</p>
    }

    if (!open) {
        const names = seating.wishes.flatMap(wish => seating.options.find(option => option.id === wish)?.name ?? [])
        return <>
            <p className="m-0 text-base-content/80">Bordplasseringen kommer her når den er klar.</p>
            {names.length > 0 && <p className="m-0">Du ønsket deg {names.join(', ')}.</p>}
        </>
    }

    return <UpdateSeatingWishesSubmitter
        params={{ id: eventId, userId }}
        authorizerData={{ ...access, userId }}
        defaultValues={{ wishes: seating.wishes }}
        submitText="Lagre ønskene"
        className="flex flex-col gap-1"
    >
        <p className="m-0 text-base-content/80">
            Hvem vil du sitte med? Svar innen <DateDisplay date={seating.wishesEnd ?? new Date()} includeSeconds={false} />.
        </p>
        <UpdateSeatingWishesField
            kind="seatingWishes"
            name="wishes"
            label="Ønsker"
            options={seating.options}
            errorRoom={false}
        />
    </UpdateSeatingWishesSubmitter>
}
