'use client'
import { Form } from '@/components/Form/Form'
import Textarea from '@/components/UI/Textarea'

/** The kinds of the forms of a service beside every kind a form has: a list of words, written one on each line. */
export const oidcServiceKinds = {
    ...Form.kinds,
    lines: Form.defineKind.controlled<{ writes: string[], props: { placeholder?: string } }>(
        [],
        ({ label, field, placeholder }) => (
            <Textarea
                name={field.name}
                label={label}
                placeholder={placeholder}
                value={Array.isArray(field.value) ? field.value.join('\n') : ''}
                onChange={event => field.set(event.target.value.split('\n'))}
                onBlur={field.leave}
            />
        ),
    ),
}
