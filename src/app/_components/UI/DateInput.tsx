'use client'
import { fieldBackgroundClassNames, fieldWrapperClassName } from './fieldClassNames'
import { usePickText } from '#pickText'
import { displayDefaultInputValue } from '@/lib/dates/displayDefaultInputValue'
import { useId } from 'react'
import type { PropTypes as PropTypesInput } from './TextInput'

type PropTypes = Omit<PropTypesInput, 'type' | 'defaultValue' | 'name'> & {
    defaultValue?: PropTypesInput['defaultValue'] | Date,
    includeTime?: boolean,
}

const colorClassNames = {
    base: 'text-base-content',
    primary: 'text-primary',
    secondary: 'text-secondary',
    error: 'text-error',
} as const

/** A date, with the time when `includeTime` is set, picked in the browser's own zone. */
export default function DateInput({
    label = 'default',
    color = 'base',
    background = 'base200',
    className,
    defaultValue,
    includeTime = false,
    id,
    ...props
}: Omit<PropTypes, 'type'>) {
    const pickText = usePickText()
    const domId = useId()
    const inputId = id ?? domId
    const defaultValueTransformedLocal = defaultValue instanceof Date
        ? displayDefaultInputValue(defaultValue, includeTime)
        : defaultValue
    return (
        <div
            className={
                `
                    ${fieldWrapperClassName}
                    ${colorClassNames[color]}
                    ${className}
                `
            }
        >
            <input
                defaultValue={defaultValueTransformedLocal}
                type={includeTime ? 'datetime-local' : 'date'}
                className={`
                    scheme-dark w-full border border-base-300
                    focus:ring-3 focus:ring-primary/25
                    rounded-inner h-14 pt-6 pb-1 px-4 leading-[calc(var(--text-m)*1.25)] text-m text-base-content
                    transition-[border-color,background-color,box-shadow] duration-300
                    focus:outline-0 focus:border-primary
                    [&::-webkit-calendar-picker-indicator]:cursor-pointer
                    [&::-webkit-calendar-picker-indicator]:rounded-[calc(var(--gap)/2)]
                    [&::-webkit-calendar-picker-indicator]:transition-colors
                    [&::-webkit-calendar-picker-indicator]:duration-300
                    [&::-webkit-calendar-picker-indicator]:hover:bg-base-300
                    ${fieldBackgroundClassNames[background]}
                `}
                {...props}
                id={inputId}
            />
            <label htmlFor={inputId} className="
                absolute left-4 top-2 text-[length:calc(var(--text-s)*0.85)] text-base-content/80 pointer-events-none
            ">{pickText(label)}</label>
        </div>
    )
}
