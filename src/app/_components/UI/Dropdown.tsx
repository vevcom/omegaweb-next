'use client'
import { texts } from './texts'
import { fieldBackgroundClassNames, fieldWrapperClassName } from './fieldClassNames'
import { usePickText } from '#pickText'
import useClickOutsideRef from '@/hooks/useClickOutsideRef'
import useKeyPress from '@/hooks/useKeyPress'
import { useEffect, useId, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faChevronDown } from '@fortawesome/free-solid-svg-icons'
import type { LanguageText } from '@/lib/languages'
import type { ChangeEvent, KeyboardEvent } from 'react'

export type DropdownOption<ValueType> = {
    value: ValueType,
    label?: LanguageText,
    key?: string,
    /** A heading over this option and the ones after it, for options kept in sections. */
    section?: LanguageText,
}

type PickedOption<ValueType> = Omit<DropdownOption<ValueType>, 'label' | 'section'> & { label: string, section?: string }

export type PropTypes<ValueType> = {
    label: LanguageText,
    options: DropdownOption<ValueType>[],
    /** Makes the field that opens the options a text field, which narrows them to those whose label holds what is typed. */
    searchable?: boolean,
    color?: 'base' | 'primary' | 'secondary' | 'accent' | 'neutral' | 'info' | 'success' | 'warning' | 'error',
    background?: 'base100' | 'base200',
    className?: string,
    disabled?: boolean,
} & ({
    multiple?: false,
    defaultValue?: ValueType,
    value?: ValueType,
    onChange?: (value: ValueType) => void,
} | {
    /** A pick toggles its option and leaves the options open. The field never shows the picks, which its caller does. */
    multiple: true,
    defaultValue?: ValueType[],
    value?: ValueType[],
    onChange?: (values: ValueType[]) => void,
})

const borderClassNames = {
    base: 'focus:border-base-300',
    primary: 'focus:border-primary',
    secondary: 'focus:border-secondary',
    accent: 'focus:border-accent',
    neutral: 'focus:border-neutral',
    info: 'focus:border-info',
    success: 'focus:border-success',
    warning: 'focus:border-warning',
    error: 'focus:border-error',
} as const

const triggerBackgroundClassNames = {
    base100: { closed: `
        bg-base-100
        hover:bg-base-200
    `, open: 'bg-base-200' },
    base200: {
        closed: `
            bg-base-200
            hover:bg-base-300
        `,
        open: `
            bg-base-300
            hover:bg-base-300
        `,
    },
} as const

/** The site's listbox, with its options in sections, picking one or several, and searching its options. */
export default function Dropdown<ValueType extends string | number>(props: PropTypes<ValueType>) {
    const {
        label,
        searchable = false,
        color = 'base',
        background = 'base200',
        className,
        disabled,
    } = props
    const pickText = usePickText()
    const options = props.options.map(option => ({
        ...option,
        label: pickText(option.label) ?? String(option.value),
        section: pickText(option.section),
    }))
    const [uncontrolledPicks, setUncontrolledPicks] = useState(() => picksOf(props.defaultValue))
    const picks = props.value === undefined ? uncontrolledPicks : picksOf(props.value)
    const [lastPicked, setLastPicked] = useState<ValueType>()
    const [searchTerm, setSearchTerm] = useState('')
    const [open, setOpen] = useState(false)
    const [activeIndex, setActiveIndex] = useState(-1)
    const domId = useId()
    const listboxId = `${domId}-listbox`

    const listedOptions = searchable
        ? options.filter(option => option.label.toLowerCase().includes(searchTerm.toLowerCase()))
        : options
    const shownOption = props.multiple ? undefined : options.find(option => option.value === picks[0])

    const close = () => {
        setOpen(false)
        setSearchTerm('')
    }
    const ref = useClickOutsideRef(close)
    useKeyPress('Escape', close)

    const pick = (option: PickedOption<ValueType>) => {
        setLastPicked(option.value)
        if (props.multiple) {
            const toggled = picks.includes(option.value)
                ? picks.filter(picked => picked !== option.value)
                : [...picks, option.value]
            setUncontrolledPicks(toggled)
            props.onChange?.(toggled)
            return
        }
        setUncontrolledPicks([option.value])
        close()
        props.onChange?.(option.value)
    }

    const openWithActive = () => {
        const startValue = props.multiple ? lastPicked : shownOption?.value
        const startIndex = listedOptions.findIndex(option => startValue !== undefined && option.value === startValue)
        setActiveIndex(startIndex >= 0 ? startIndex : 0)
        setOpen(true)
    }

    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (listedOptions.length === 0) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (!open) {
                openWithActive()
                return
            }
            const step = event.key === 'ArrowDown' ? 1 : -1
            setActiveIndex(previousIndex => (previousIndex + step + listedOptions.length) % listedOptions.length)
        } else if (event.key === 'Enter') {
            if (open && listedOptions[activeIndex]) {
                event.preventDefault()
                pick(listedOptions[activeIndex])
            }
        }
    }

    const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
        setSearchTerm(event.target.value)
        setActiveIndex(0)
        if (!open) setOpen(true)
    }

    const shownLabel = shownOption?.label ?? ''

    return (
        <div
            ref={ref}
            className={
                `
                    ${fieldWrapperClassName}
                    ${className ?? ''}
                `
            }
        >
            {
                searchable ? (
                    <input
                        id={domId}
                        type="text"
                        className={`
                            w-full border border-base-300
                            focus:ring-3 focus:ring-primary/25
                            rounded-inner outline-0 text-m leading-[calc(var(--text-m)*1.25)] pt-6 pr-10 pb-2.5 pl-4
                            transition-[border-color,background-color,box-shadow] duration-300
                            disabled:cursor-not-allowed disabled:opacity-60
                            ${borderClassNames[color]}
                            ${fieldBackgroundClassNames[background]}
                        `}
                        autoComplete="off"
                        disabled={disabled}
                        value={open ? searchTerm : shownLabel}
                        placeholder={open && props.multiple ? pickText(texts.search) : undefined}
                        onFocus={openWithActive}
                        onChange={handleSearchChange}
                        onKeyDown={handleKeyDown}
                        role="combobox"
                        aria-expanded={open}
                        aria-haspopup="listbox"
                        aria-controls={listboxId}
                    />
                ) : (
                    <button
                        type="button"
                        id={domId}
                        className={`
                            relative w-full flex items-center border rounded-inner outline-0 text-m text-left pt-6 pr-10
                            pb-2.5 pl-4 transition-[border-color,background-color,box-shadow] duration-300 cursor-pointer
                            disabled:cursor-not-allowed disabled:opacity-60
                            focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/25
                            ${borderClassNames[color]}
                            ${open ? 'border-primary ring-3 ring-primary/25' : 'border-base-300'}
                            ${triggerBackgroundClassNames[background][open ? 'open' : 'closed']}
                        `}
                        disabled={disabled}
                        aria-haspopup="listbox"
                        aria-expanded={open}
                        aria-controls={listboxId}
                        onClick={() => (open ? close() : openWithActive())}
                        onKeyDown={handleKeyDown}
                    >
                        <span
                            className="overflow-hidden text-ellipsis whitespace-nowrap min-h-[calc(var(--text-m)*1.25)]"
                        >
                            {shownLabel}
                        </span>
                        <FontAwesomeIcon icon={faChevronDown} className={chevronClassName(open)} />
                    </button>
                )
            }
            <label htmlFor={domId} className={labelClassName(open || Boolean(shownOption))}>
                {pickText(label)}
            </label>
            {
                searchable && <FontAwesomeIcon icon={faChevronDown} className={`
                    ${chevronClassName(open)}
                    pointer-events-none
                `} />
            }
            {
                open && (
                    <DropdownPanel
                        options={listedOptions}
                        picks={picks}
                        activeIndex={activeIndex}
                        onPick={pick}
                        onActivate={setActiveIndex}
                        emptyText={searchable ? pickText(texts.noHits) : undefined}
                        id={listboxId}
                    />
                )
            }
        </div>
    )
}

function DropdownPanel<ValueType extends string | number>({
    options,
    picks,
    activeIndex,
    onPick,
    onActivate,
    emptyText,
    id,
}: {
    options: PickedOption<ValueType>[],
    picks: ValueType[],
    activeIndex: number,
    onPick: (option: PickedOption<ValueType>) => void,
    onActivate: (index: number) => void,
    emptyText?: string,
    id: string,
}) {
    const panelRef = useRef<HTMLUListElement>(null)

    useEffect(() => {
        panelRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
    }, [activeIndex])

    return (
        <ul id={id} className="
            absolute top-[calc(100%+var(--gap))] left-0 right-0 z-5 list-none m-0 p-2 max-h-[260px] overflow-y-auto
            rounded-inner bg-base-200 shadow-soft-hover
        " role="listbox" ref={panelRef}>
            {
                options.length === 0 && emptyText ? (
                    <li className="py-2 px-4 text-base-content/80 text-s">{emptyText}</li>
                ) : options.map((option, index) => (
                    <li key={option.key ?? String(option.value)}>
                        {option.section && option.section !== options[index - 1]?.section && (
                            <div role="presentation" className="py-1 px-4 text-s text-base-content/80">{option.section}</div>
                        )}
                        <button
                            type="button"
                            role="option"
                            aria-selected={picks.includes(option.value)}
                            className={
                                `
                                    w-full flex items-center justify-between gap-2 border-none text-left text-m py-2 px-4
                                    rounded-[calc(var(--rounding)-1.5*var(--gap))] cursor-pointer transition-colors
                                    duration-300
                                    hover:bg-base-300 hover:text-base-content
                                    ${picks.includes(option.value) ? 'text-primary-content bg-primary' : `
                                        text-base-content bg-base-200
                                    `}
                                    ${index === activeIndex ? 'bg-base-300' : ''}
                                `
                            }
                            onClick={() => onPick(option)}
                            onMouseEnter={() => onActivate(index)}
                            data-active={index === activeIndex}
                        >
                            <span className="text-inherit">{option.label}</span>
                            {picks.includes(option.value) && <FontAwesomeIcon icon={faCheck} className="text-inherit" />}
                        </button>
                    </li>
                ))
            }
        </ul>
    )
}

function picksOf<ValueType extends string | number>(value: ValueType | ValueType[] | undefined): ValueType[] {
    if (value === undefined) return []
    return Array.isArray(value) ? value : [value]
}

function labelClassName(floated: boolean) {
    return `
        absolute left-4 block text-base-content/80 transition-all duration-300 pointer-events-none z-1
        ${floated ? 'top-2 text-[length:calc(var(--text-s)*0.85)]' : 'top-1/2 -translate-y-1/2 text-m'}`
}

function chevronClassName(open: boolean) {
    return `
        absolute right-4 top-1/2 -translate-y-1/2 transition-[translate,rotate,color] duration-300
        ${open ? 'rotate-180 text-primary' : 'text-base-content/80'}`
}
