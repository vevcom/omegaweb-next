'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import ColorInput from '@/components/UI/ColorInput'

// The input always holds a colour, black until one is picked, so an untouched field writes black.
const BLACK = '#000000'

/** The kinds of a revue's forms beside every kind a form has: a colour of its theme, written as its hex code. */
export const revueKinds = {
    ...Form.kinds,
    hexColour: Form.defineKind.controlled<{ writes: string, props: Record<never, never> }>(BLACK, ({ label, field }) => (
        <ColorInput
            name={field.name}
            label={label}
            value={typeof field.value === 'string' ? field.value : BLACK}
            onChange={event => field.set(event.target.value)}
            onBlur={field.leave}
        />
    )),
}
