'use client'
import DateDisplay from '@/components/Date/Date'
import Form from '@/components/Form/Form'
import JsonFieldInput from '@/components/Form/JsonFieldInput'
import SearchableDropdown from '@/components/UI/SearchableDropdown'
import { configureAction } from '@/services/configureAction'
import { updateEventSeatingWishesAction } from '@/services/events/seating/actions'
import { MAX_WISHES } from '@/services/events/seating/constants'
import { sidesOf } from '@/services/events/seating/plan'
import { Fragment, useState } from 'react'
import type { OwnSeating } from '@/services/events/seating/types'

const NONE = 0

/** What a guest sees of the seating: their table once it is published, and until then who they wish for. */
export default function EventSeatingWishes({ eventId, userId, seating }: {
    eventId: number,
    userId: number,
    seating: OwnSeating,
}) {
    const [wishes, setWishes] = useState(
        Array.from({ length: MAX_WISHES }, (_, index) => seating.wishes[index] ?? NONE)
    )
    const chosen = wishes.filter(wish => wish !== NONE)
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

    return <Form
        action={configureAction(updateEventSeatingWishesAction, { params: { id: eventId, userId } })}
        submitText="Lagre ønskene"
        className="flex flex-col gap-1"
    >
        <p className="m-0 text-base-content/80">
            Hvem vil du sitte med? Svar innen <DateDisplay date={seating.wishesEnd ?? new Date()} includeSeconds={false} />.
        </p>
        <JsonFieldInput name="wishes" value={chosen} />
        {wishes.map((wish, index) => <SearchableDropdown
            key={index}
            label={`Ønske ${index + 1}`}
            value={wish}
            options={[
                { value: NONE, label: 'Ingen' },
                ...seating.options
                    .filter(option => option.id === wish || !wishes.includes(option.id))
                    .map(option => ({ value: option.id, label: option.name })),
            ]}
            onChange={value => setWishes(wishes.map((other, position) => (position === index ? value : other)))}
        />)}
    </Form>
}
