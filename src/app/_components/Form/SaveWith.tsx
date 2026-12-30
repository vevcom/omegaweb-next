'use client'
import { useOwnStore } from './Field'
import { SubmitterContext } from './submitterContext'
import ConfirmedSubmit from '@/components/UI/ConfirmedSubmit'
import { useContext } from 'react'
import type { FormStore } from './formStore'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { Context, ReactNode } from 'react'

/**
 * A button of a form that saves itself, which saves it at once with the values of `sends` beside the fields, in the
 * same order as the other saves of the form. It has no look of its own, and what comes of the save is shown as of any
 * other the form makes. Given `confirmation` it asks first, as a button that submits does.
 */
export function makeSaveWith(OwnStoreContext: Context<FormStore | null>) {
    return function SaveWith({ sends, confirmation, ...look }: SaveWithLook & { sends: object }) {
        const store = useOwnStore(OwnStoreContext, 'A button that saves')
        if (useContext(SubmitterContext)?.rendersForm) {
            throw new Error('A SaveWith is inside a form with a submit, where a Submit sends what stands beside the fields.')
        }
        const save = () => store.saveWith(sends)
        if (confirmation === undefined) return <button type="button" {...look} onClick={save} />
        return <ConfirmedSubmit
            text={confirmation}
            success={false}
            onYes={save}
            askingButton={asking => <button {...look} {...asking} />}
        />
    }
}

/** A button that saves: `sends` is held to the names and the types of the schema's input. */
export type SaveWithOf<Input> = <Name extends keyof Input>(
    props: SaveWithLook & { sends: Pick<Input, Name> }
) => ReactNode

type SaveWithLook = {
    children: ReactNode,
    className?: string,
    title?: string,
    'aria-label'?: string,
    confirmation?: Confirmation,
}
