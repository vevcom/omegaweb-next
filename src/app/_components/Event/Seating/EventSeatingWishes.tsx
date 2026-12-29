'use client'
import { UpdateSeatingWishesSubmitter } from './EventSeatingSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { texts as eventTexts } from '@/components/Event/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
    const pickText = usePickText()
    const open = seating.wishesEnd !== null && new Date(seating.wishesEnd) > new Date()

    if (seating.table) {
        const { number, seats, ownSeat } = seating.table
        return <>
            <p className="m-0 text-l font-bold">{pickText(texts.ownSeat({ table: number, seat: ownSeat + 1 }))}</p>
            <div className="overflow-x-auto">
                <div className="flex flex-col gap-1 w-max text-s">
                    {sidesOf(seats.length).map((side, sideIndex) => <Fragment key={sideIndex}>
                        {sideIndex === 1 && <div aria-hidden className="h-2 rounded-inner bg-base-300" />}
                        <ul aria-label={pickText(texts.tableSide(sideIndex + 1))} className="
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
                                {seat === ownSeat ? pickText(eventTexts.you) : seats[seat] ?? pickText(eventTexts.free)}
                            </li>)}
                        </ul>
                    </Fragment>)}
                </div>
            </div>
        </>
    }

    if (seating.published) {
        return <p className="m-0 text-base-content/80">{pickText(texts.noTable)}</p>
    }

    if (!open) {
        const names = seating.wishes.flatMap(wish => seating.options.find(option => option.id === wish)?.name ?? [])
        return <>
            <p className="m-0 text-base-content/80">{pickText(texts.seatingToCome)}</p>
            {names.length > 0 && <p className="m-0">{pickText(texts.wishedFor(names.join(', ')))}</p>}
        </>
    }

    return <Form.Form
        submitter={Submitter.bind(UpdateSeatingWishesSubmitter, {
            params: { id: eventId, userId },
            authorizerData: { ...access, userId },
        })}
        defaultValues={{ wishes: seating.wishes }}
        submitText={texts.saveWishes}
        className="flex flex-col gap-1"
        props={{ seating }}
    />
}
