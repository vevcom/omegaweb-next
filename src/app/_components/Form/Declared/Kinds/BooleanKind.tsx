'use client'
import { defineKind } from './kind'
import Checkbox from '@/components/UI/Checkbox'
import Slider from '@/components/UI/Slider'

export const booleanKind = defineKind<{ writes: boolean, props: { slider?: boolean } }>(
    false,
    ({ label, field, slider }) => (slider
        ? <Slider
            label={label}
            checked={field.value === true}
            onChange={event => field.set(event.target.checked)}
            onBlur={field.leave}
        />
        : <Checkbox
            label={label}
            checked={field.value === true}
            onChange={event => field.set(event.target.checked)}
            onBlur={field.leave}
        />),
)
