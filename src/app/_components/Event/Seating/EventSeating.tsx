'use client'
import { OpenSeatingWishesSubmitter, SaveSeatingPlanSubmitter, SetSeatingPublishedSubmitter } from './EventSeatingSubmitters'
import { startingPlanOf } from './SeatingPlanInput'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { texts as eventTexts } from '@/components/Event/texts'
import AdminSection from '@/components/Event/AdminSection'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { useMemo, useState } from 'react'
import type { SeatingBoardState } from './SeatingPlanInput'
import type { SeatingBoard } from '@/services/events/seating/types'
import type { EventAccess } from '@/services/events/types'

/** Collecting wishes, placing the guests at tables, and publishing the result to them. */
export default function EventSeating({ eventId, access, board }: {
    eventId: number,
    access: EventAccess,
    board: SeatingBoard,
}) {
    const pickText = usePickText()
    const defaultValues = useMemo(() => ({ plan: startingPlanOf(board), version: board.version }), [board])
    // The board tells its state before the page is painted.
    const [state, setState] = useState<SeatingBoardState>({ seatsAreValid: true, planIsUnsaved: false })
    const { guests, wishes } = board
    const wishing = guests.filter(guest => wishes[guest.id]?.length).length

    if (guests.length === 0) return <p className="m-0 text-base-content/80">{pickText(texts.noOneHasPlace)}</p>

    return <div className="flex flex-col gap-3">
        <div className="
            grid grid-cols-2 gap-2
            max-mobile:grid-cols-1
        ">
            <AdminSection title={texts.wishes}>
                <p>
                    {pickText(board.wishesEnd
                        ? texts.haveSentWishes(wishing, guests.length)
                        : texts.openingWishesExplained)}
                </p>
                <Form.Form
                    submitter={Submitter.bind(OpenSeatingWishesSubmitter, {
                        params: { id: eventId },
                        authorizerData: access,
                    })}
                    defaultValues={{ wishesEnd: board.wishesEnd ?? undefined }}
                    submitText={board.wishesEnd ? texts.changeDeadline : texts.openForWishes}
                    refreshOnSuccess
                />
            </AdminSection>
            <AdminSection title={eventTexts.publishing}>
                <p>
                    {pickText(board.publishedAt ? texts.seatingIsPublished : texts.seatingIsNotPublished)}
                </p>
                {state.planIsUnsaved && <p className="text-base-content/80">{pickText(texts.saveSeatingFirst)}</p>}
                <Form.Form
                    submitter={Submitter.bind(SetSeatingPublishedSubmitter, {
                        params: { id: eventId },
                        authorizerData: access,
                    })}
                    defaultValues={{ published: !board.publishedAt }}
                    submitText={board.publishedAt ? texts.hideTables : texts.publishTables}
                    submitColor={board.publishedAt ? 'error' : 'success'}
                    disabled={!board.publishedAt && state.planIsUnsaved}
                    refreshOnSuccess
                />
            </AdminSection>
        </div>

        <Form.Form
            submitter={Submitter.bind(SaveSeatingPlanSubmitter, { params: { id: eventId }, authorizerData: access })}
            defaultValues={defaultValues}
            saveBar
            submitText={eventTexts.save}
            disabled={!state.seatsAreValid}
            refreshOnSuccess
            props={{ board, onState: setState }}
        />
    </div>
}
