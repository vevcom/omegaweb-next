import { usePickText } from '#pickText'
import type { LanguageNode } from '@/lib/languages'

export type PropTypes<ValueType extends string | number> = {
    name: string,
    value: ValueType,
    onChange: (newValue: ValueType) => void,
    options: {
        value: ValueType,
        label: LanguageNode,
    }[],
    className?: string,
}

/**
 * A horizontal group of options that looks like n Buttons stitched together, with the selected
 * option filled in the primary color and the rest in the secondary color. Functions like a
 * radio group: exactly one option is selected at a time. The radio buttons are out of sight but
 * take focus, so the group is reached and changed with the keyboard as any radio group is.
 */
export default function HorizontalSelector<ValueType extends string | number>({
    name,
    value,
    onChange,
    options,
    className,
}: PropTypes<ValueType>) {
    const pickText = usePickText()

    return <div className={`
        inline-flex rounded-inner overflow-hidden
        [&_input[type=radio]]:sr-only
        ${className ?? ''}
    `}>
        {options.map(option => {
            const id = `${name}-${option.value}`
            return <label
                key={option.value}
                htmlFor={id}
                className={`
                    ${value === option.value ? 'btn-primary' : 'btn-neutral'}
                    flex items-center justify-center flex-1 m-0 rounded-none cursor-pointer font-normal leading-normal
                    not-last:border-r not-last:border-base-300
                    has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-base-content
                `}
            >
                <input
                    type="radio"
                    id={id}
                    name={name}
                    value={option.value}
                    checked={value === option.value}
                    onChange={() => onChange(option.value)}
                />
                {pickText(option.label)}
            </label>
        })}
    </div>
}
