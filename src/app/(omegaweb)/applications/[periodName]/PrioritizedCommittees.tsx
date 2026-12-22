'use client'
import { committeeCardBodyClassName, committeeCardClassName } from './committeeCardClassNames'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { applicationCapabilities } from '@/capabilities/applications/capabilities'
import type { ReactNode } from 'react'

type PrioritizedCommittee = {
    /** The id of the committee's participation in this period - what an application points at. */
    committeeParticipationId: number,
    card: ReactNode,
}

type PropTypes = {
    items: PrioritizedCommittee[],
    userId: number,
    periodId: number,
}

const PrioritizeApplicationsSubmitter = Submitter.fromCapability(
    { capability: applicationCapabilities.prioritize, revertToDefaultsOnError: true },
    ({ Field }) => ({ items }: Pick<PropTypes, 'items'>) => {
        const cards = new Map(items.map(item => [item.committeeParticipationId, item.card]))
        return <Field
            kind="order"
            name="committeeParticipationIds"
            label="Prioritering"
            errorRoom={false}
            className="flex flex-col gap-2"
            itemClassName={committeeCardClassName}
            renderItem={(committeeParticipationId, { handle, index }) => (
                <PrioritizedCommittee card={cards.get(committeeParticipationId)} priority={index + 1} handle={handle} />
            )}
        />
    },
)

/**
 * The committees the user has applied to, ordered by priority, as a form that saves the order dragged
 * into place by each card's handle. Each card holds forms of its own.
 * @param items - The applied-to committees in priority order, with their rendered cards
 * @param userId - The user whose priorities are being reordered
 * @param periodId - The period the applications are in
 */
export default function PrioritizedCommittees({ items, userId, periodId }: PropTypes) {
    const committeeParticipationIds = items.map(item => item.committeeParticipationId)

    return (
        <Form.Form
            submitter={Submitter.bind(PrioritizeApplicationsSubmitter, {
                params: { userId, periodId },
                authorizerData: { userId },
            })}
            autosave
            errorRoom={false}
            refreshOnSuccess
            defaultValues={{ committeeParticipationIds }}
            props={{ items }}
        />
    )
}

function PrioritizedCommittee({ card, priority, handle }: { card: ReactNode, priority: number, handle: ReactNode }) {
    return <>
        <div className="flex-[0_0_auto] w-[3em] flex flex-col items-center gap-[0.5em]">
            {/* The priority comes from the position in the list rather than from the server
                so that the numbers follow along while the card is being dragged. */}
            <span className="
                shrink-0 rounded-full bg-primary text-primary-content size-[3em] grid place-items-center font-bold
            ">{priority}</span>
            {handle}
        </div>
        <div className={committeeCardBodyClassName}>
            {card}
        </div>
    </>
}
