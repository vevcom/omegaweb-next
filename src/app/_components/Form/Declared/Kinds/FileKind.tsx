'use client'
import { defineKind } from './kind'
import FileInput from '@/components/UI/FileInput'
import { useLayoutEffect, useState } from 'react'
import type { ControlledBinding } from './kind'

/**
 * The file picked, and nothing until one is. A file input cannot be given a file, so it is not bound
 * by its value: it is mounted anew when the form takes the file away, as a save does, which empties
 * the input too, and a file the form holds that it did not pick, as after it was hidden, is emptied.
 */
export const fileKind = defineKind.controlled<{ writes: File, props: { accept?: string } }>(undefined, FilePicker)

function FilePicker({ label, field, accept }: { label: string, field: ControlledBinding<File>, accept?: string }) {
    const held = field.value instanceof File ? field.value : undefined
    const [shown, setShown] = useState<{ file?: File, mount: number }>({ mount: 0 })
    if (shown.file !== undefined && held !== shown.file) setShown({ mount: shown.mount + 1 })
    useLayoutEffect(() => {
        if (held !== undefined && held !== shown.file) field.set(undefined)
    }, [held, shown.file, field])

    return (
        <FileInput
            key={shown.mount}
            name={field.name}
            label={label}
            color="primary"
            accept={accept}
            onChange={event => {
                const picked = event.target.files?.[0]
                setShown({ file: picked, mount: shown.mount })
                field.set(picked)
            }}
            onBlur={field.leave}
        />
    )
}
