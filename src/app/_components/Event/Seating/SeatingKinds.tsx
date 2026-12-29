'use client'
import { SeatingPlanInput } from './SeatingPlanInput'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import Dropdown from '@/components/UI/Dropdown'
import { MAX_WISHES } from '@/services/events/seating/constants'
import { useState } from 'react'
import type { SeatingPlanProps, SeatingPlanValue } from './SeatingPlanInput'

const NONE = 0

/** The kinds of the seating's forms beside every kind a form has. */
export const seatingKinds = {
    ...Form.kinds,
    seatingWishes: Form.defineKind.controlled<{
        writes: number[],
        props: { options: { id: number, name: string }[] },
    }>(undefined, SeatingWishesInput),
    seatingPlan: Form.defineKind.controlled<{ writes: SeatingPlanValue, props: SeatingPlanProps }>(
        undefined,
        SeatingPlanInput,
    ),
}

/**
 * A dropdown for each wish, writing the guests picked in their order. A dropdown left at none keeps
 * its place among them, and a guest picked in one is not offered in the others.
 */
function SeatingWishesInput({ field, options }: {
    field: { value: unknown, set: (wishes: number[]) => void },
    options: { id: number, name: string }[],
}) {
    const [shown, setShown] = useState({ of: field.value, wishes: wishSlotsOf(field.value) })
    // What the form starts over to is shown as the guests picked, first to last.
    const wishes = shown.of === field.value ? shown.wishes : wishSlotsOf(field.value)
    if (shown.of !== field.value) setShown({ of: field.value, wishes })

    const pick = (index: number, picked: number) => {
        const slots = wishes.map((wish, position) => (position === index ? picked : wish))
        const written = slots.filter(wish => wish !== NONE)
        setShown({ of: written, wishes: slots })
        field.set(written)
    }

    return <div className="flex flex-col gap-1">
        {wishes.map((wish, index) => <Dropdown
            key={index}
            searchable
            label={texts.wish(index + 1)}
            value={wish}
            options={[
                { value: NONE, label: texts.noWish },
                ...options
                    .filter(option => option.id === wish || !wishes.includes(option.id))
                    .map(option => ({ value: option.id, label: option.name })),
            ]}
            onChange={picked => pick(index, picked)}
        />)}
    </div>
}

function wishSlotsOf(value: unknown) {
    const wishes = Array.isArray(value) ? value.filter((wish): wish is number => typeof wish === 'number') : []
    return Array.from({ length: MAX_WISHES }, (_, index) => wishes.at(index) ?? NONE)
}
