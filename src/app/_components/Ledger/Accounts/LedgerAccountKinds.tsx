'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectString } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { useLayoutEffect } from 'react'
import { z } from 'zod'
import type { ComponentProps } from 'react'

const groupIdsSchema = z.number().array()

type OneGroupSpec = { writes: number[], props: { options: { value: number, label: string }[] } }

type OneGroupProps = ComponentProps<Parameters<typeof Form.defineKind.controlled<OneGroupSpec>>[1]>

/** The kinds of the forms of a ledger account beside every kind a form has: one group picked, written as a list of it. */
export const ledgerAccountKinds = {
    ...Form.kinds,
    oneGroup: Form.defineKind.controlled<OneGroupSpec>([], OneGroupInput),
}

/**
 * The select is given positions, as the select kind's is, so it is always given a value. A browser
 * shows the first option when no option has the value, so that is written.
 */
function OneGroupInput({ label, field, options }: OneGroupProps) {
    const held = hasShapeOf(groupIdsSchema, field.value) ? field.value[0] : undefined
    const position = options.findIndex(option => option.value === held)
    const first = options.at(0)
    useLayoutEffect(() => {
        if (position < 0 && first) field.setShown([first.value])
    }, [field, position, first])

    return <SelectString
        label={label}
        value={String(position)}
        options={options.map((option, index) => ({ value: String(index), label: option.label }))}
        onChange={picked => field.set([options[Number(picked)].value])}
        onBlur={field.leave}
    />
}
