'use client'
import { Form } from '@/components/Form/Form'
import { SelectString } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { useLayoutEffect } from 'react'
import { z } from 'zod'
import type { LanguageText } from '@/lib/languages'
import type { ComponentProps } from 'react'

const pickedSchema = z.number().array()

type OnePickedSpec = { writes: number[], props: { options: { value: number, label: LanguageText }[] } }

type OnePickedProps = ComponentProps<Parameters<typeof Form.defineKind.controlled<OnePickedSpec>>[1]>

/** A select of one of its options, written as a list of it, for a key that takes a list of ids. */
export const onePickedKind = Form.defineKind.controlled<OnePickedSpec>([], OnePickedInput)

/**
 * The select is given positions, as the select kind's is, so it is always given a value. A browser
 * shows the first option when no option has the value, so that is written.
 */
function OnePickedInput({ label, field, options }: OnePickedProps) {
    const held = hasShapeOf(pickedSchema, field.value) ? field.value[0] : undefined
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
