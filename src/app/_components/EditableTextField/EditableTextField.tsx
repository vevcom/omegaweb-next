'use client'
import Form from '@/components/Form/Form'
import useKeyPress from '@/hooks/useKeyPress'
import React, { useEffect, useState, useRef } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import type { PropTypes as FormPropTypes } from '@/components/Form/Form'
import type { KeyboardEvent, ReactNode } from 'react'

type PropTypes<ReturnType> = {
    props?: Omit<React.HTMLAttributes<HTMLElement>, 'children' | 'contentEditable'>
    editable: boolean,
    children: React.ReactNode,
    formProps: Omit<FormPropTypes<ReturnType>, 'title' | 'children' | 'submitText'>
    inputName: string,
    submitButton: {
        text: string,
        className?: string,
    }
}

/**
 * A component that wraps a text element in a form that can be submitted to update the text
 * @param editable - Whether the text should be editable
 * @param children - The text to display
 * @param formProps - The props to pass to the form (the component use Form internally)
 * @param submitButton - The props to pass to the submit button
 * @param props - further props to pass to the text element
 */
export default function EditableTextField<ReturnType>({
    editable,
    children,
    formProps,
    submitButton,
    inputName,
    ...props
}: PropTypes<ReturnType>) {
    const [value, setValue] = useState('')
    const [noChange, setNoChange] = useState(true)
    const [prevEditable, setPrevEditable] = useState(editable)
    const ref = useRef<HTMLInputElement>(null)
    const submitRef = useRef<HTMLButtonElement>(null)
    useKeyPress('Enter', () => {
        if (noChange) return
        submitRef.current?.click()
    })

    if (prevEditable !== editable) {
        setPrevEditable(editable)
        setNoChange(true)
    }

    const handleInput = (text: string) => {
        setNoChange(false)
        setValue(text)
    }

    useEffect(() => {
        ref.current?.setAttribute('value', value)
    }, [value])

    if (!editable) {
        return (
            <>{children}</>
        )
    }
    return (
        <EditableText onInput={handleInput} {...props} after={
            <Form
                {...formProps}
                className={
                    noChange ? (
                        `
                            hidden
                            ${submitButton.className}
                        `
                    ) : (
                        `
                            ${submitButton.className}
                        `
                    )}
                submitText={submitButton.text}
                successCallback={(data: ReturnType) => {
                    setNoChange(true)
                    formProps.successCallback?.(data)
                }}
            >
                <input className="hidden" ref={ref} name={inputName} />
                <button className="hidden" ref={submitRef} type="submit"></button>
            </Form>
        }>
            {children}
        </EditableText>
    )
}

/**
 * The text edited in place, framed and marked with a pencil. `children` is the text, and `after` what
 * stands beside it in the frame's box, such as the button that saves it. Enter types no line break,
 * and is handed to `onEnter`.
 */
export function EditableText({ children, after, label, onInput, onEnter, onBlur, props }: {
    children: ReactNode,
    after?: ReactNode,
    /** What a screen reader names the text by. */
    label?: string,
    onInput: (text: string) => void,
    onEnter?: (event: KeyboardEvent<HTMLDivElement>) => void,
    onBlur?: () => void,
    props?: Omit<React.HTMLAttributes<HTMLElement>, 'children' | 'contentEditable'>,
}) {
    return (
        <div className="relative">
            <div
                className="
                    relative p-[0.8rem] border border-solid border-primary rounded-round
                    focus:outline-2 focus:outline-primary
                "
                contentEditable={true}
                role={label ? 'textbox' : undefined}
                aria-label={label}
                onInput={event => onInput(event.currentTarget.textContent || '')}
                onBlur={onBlur}
                {...props}
                onKeyDown={event => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    onEnter?.(event)
                }}
            >
                {children}
            </div>
            <FontAwesomeIcon className="absolute right-[0.4rem] top-[0.4rem] text-primary" icon={faPencil} />
            {after}
        </div>
    )
}
