'use client'
import { defineKind } from './kind'
import TextInput from '@/components/UI/TextInput'
import { useLayoutEffect, useRef } from 'react'
import type { UncontrolledBinding } from './kind'

/**
 * Not bound by its value, since React writes a bound input's value into its `value` attribute, where
 * the password could be read from the page. An input mounted again, as when it is shown after it was
 * hidden, starts empty, so it empties what the form holds when it mounts, and the two agree. It is
 * for choosing a password, so the browser is told not to fill in a saved one, unless it is `current`,
 * the password the user already has, which the browser may fill in.
 */
export const passwordKind = defineKind.uncontrolled<{ writes: string, props: { current?: boolean } }>(
    '',
    PasswordInput,
)

function PasswordInput({ label, field, current }: {
    label: string,
    field: UncontrolledBinding<string>,
    current?: boolean,
}) {
    const mountedRef = useRef(false)
    useLayoutEffect(() => {
        if (mountedRef.current) return
        mountedRef.current = true
        if (typeof field.initialValue === 'string' && field.initialValue !== '') field.set('')
    }, [field])

    return (
        <TextInput
            type="password"
            autoComplete={current ? 'current-password' : 'new-password'}
            name={field.name}
            label={label}
            onChange={event => field.set(event.target.value)}
            onBlur={field.leave}
        />
    )
}
