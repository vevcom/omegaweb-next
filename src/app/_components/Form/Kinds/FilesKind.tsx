'use client'
import { defineKind } from './kind'
import Dropzone from '@/components/UI/Dropzone'
import type { ControlledBinding } from './kind'

const NONE: File[] = []

/**
 * Files picked or dropped in a `Dropzone`, in the order they were, and none until some are. A pick or a removal
 * leaves the field. The files saved are taken out of the list, as a file saved is out of its field.
 */
export const filesKind = defineKind.controlled<{ writes: File[], props: Record<never, never> }>(NONE, FilesInput)

function FilesInput({ label, field }: { label: string, field: ControlledBinding<File[]> }) {
    const held: unknown[] = Array.isArray(field.value) ? field.value : NONE
    return <Dropzone
        label={label}
        name={field.name}
        files={held.filter(isFile)}
        onChange={files => {
            field.set(files)
            field.leave()
        }}
    />
}

function isFile(value: unknown): value is File {
    return value instanceof File
}
