'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectNumber } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { z } from 'zod'

const groupIdsSchema = z.number().array()

/** The kinds of the forms of a ledger account beside every kind a form has: one group picked, written as a list of it. */
export const ledgerAccountKinds = {
    ...Form.kinds,
    oneGroup: Form.defineKind<{ writes: number[], props: { options: { value: number, label: string }[] } }>(
        [],
        ({ label, field, options }) => <SelectNumber
            label={label}
            value={hasShapeOf(groupIdsSchema, field.value) ? field.value[0] : undefined}
            options={options}
            onChange={groupId => field.set([groupId])}
            onBlur={field.leave}
        />,
        // A select given no value shows what was picked last.
        { uncontrolled: true },
    ),
}
