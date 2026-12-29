'use client'
import { OpenSeatingWishesSubmitter, SaveSeatingPlanSubmitter, SetSeatingPublishedSubmitter } from './EventSeatingSubmitters'
import { startingPlanOf } from './SeatingPlanInput'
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
    const defaultValues = useMemo(() => ({ plan: startingPlanOf(board), version: board.version }), [board])
    // The board tells its state before the page is painted.
    const [state, setState] = useState<SeatingBoardState>({ seatsAreValid: true, planIsUnsaved: false })
    const { guests, wishes } = board
    const wishing = guests.filter(guest => wishes[guest.id]?.length).length

    if (guests.length === 0) return <p className="m-0 text-base-content/80">Ingen har fått plass ennå.</p>

    return <div className="flex flex-col gap-3">
        <div className="
            grid grid-cols-2 gap-2
            max-mobile:grid-cols-1
        ">
            <AdminSection title="Ønsker">
                <p>
                    {board.wishesEnd
                        ? `${wishing} av ${guests.length} har sendt ønsker.`
                        : 'Gjestene får beskjed når du åpner, og kan velge hvem de vil sitte med.'}
                </p>
                <Form.Form
                    submitter={Submitter.bind(OpenSeatingWishesSubmitter, {
                        params: { id: eventId },
                        authorizerData: access,
                    })}
                    defaultValues={{ wishesEnd: board.wishesEnd ?? undefined }}
                    submitText={board.wishesEnd ? 'Endre fristen' : 'Åpne for ønsker'}
                    refreshOnSuccess
                />
            </AdminSection>
            <AdminSection title="Publisering">
                <p>
                    {board.publishedAt
                        ? 'Gjestene ser bordet sitt. Det du lagrer vises for dem med en gang.'
                        : 'Gjestene ser ikke bordene før du publiserer, og får beskjed når du gjør det.'}
                </p>
                {state.planIsUnsaved && <p className="text-base-content/80">Lagre plasseringen før du publiserer.</p>}
                <Form.Form
                    submitter={Submitter.bind(SetSeatingPublishedSubmitter, {
                        params: { id: eventId },
                        authorizerData: access,
                    })}
                    defaultValues={{ published: !board.publishedAt }}
                    submitText={board.publishedAt ? 'Skjul bordene' : 'Publiser bordene'}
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
            submitText="Lagre"
            disabled={!state.seatsAreValid}
            refreshOnSuccess
            props={{ board, onState: setState }}
        />
    </div>
}
