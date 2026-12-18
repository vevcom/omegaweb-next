'use client'
import { defineKind } from './kind'
import TextInput from '@/components/UI/TextInput'

export const stringKind = defineKind.controlled<{ writes: string, props: { className?: string, maxLength?: number } }>(
    '',
    ({ label, field, className, maxLength }) => (
        <TextInput
            name={field.name}
            label={label}
            className={className}
            maxLength={maxLength}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={event => field.set(event.target.value)}
            onBlur={field.leave}
        />
    ),
)
