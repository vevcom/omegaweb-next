'use client'
import { defineKind } from './kind'
import Checkbox from '@/components/UI/Checkbox'
import Slider from '@/components/UI/Slider'
import type { ControlledBinding } from './kind'

/**
 * A box, or a slider. A tick is a whole edit, so it leaves the field, and a form that saves itself
 * saves it at once.
 */
export const booleanKind = defineKind.controlled<{ writes: boolean, props: { slider?: boolean } }>(false, BooleanInput)

function BooleanInput({ label, field, slider }: { label: string, field: ControlledBinding<boolean>, slider?: boolean }) {
    const input = {
        label,
        checked: field.value === true,
        onChange: (event: { target: { checked: boolean } }) => {
            field.set(event.target.checked)
            field.leave()
        },
        onBlur: field.leave,
    }
    return slider ? <Slider {...input} /> : <Checkbox {...input} />
}
