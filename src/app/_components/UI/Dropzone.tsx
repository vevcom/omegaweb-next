'use client'

import styles from './Dropzone.module.scss'
import React, {
    useCallback,
    useRef,
    useEffect,
} from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUpload, faTrash } from '@fortawesome/free-solid-svg-icons'
import type {
    InputHTMLAttributes,
    ChangeEvent,
    DragEvent
} from 'react'

type PropTypes = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'name' | 'multiple' | 'onChange'> & {
    label: string,
    name: string,
    files: File[],
    onChange: (files: File[]) => void,
}

const trashClassName = `
    bg-transparent border-none
    hover:cursor-pointer
    [&>svg]:size-[20px] [&>svg]:text-error
`

const byteToUnderstandable = (bytes: number): string => {
    if (bytes < 1024) {
        return `${bytes} bytes`
    }
    if (bytes < 1024 ** 2) {
        return `${(bytes / 1024).toFixed(2)} KB`
    }
    return `${(bytes / 1024 ** 2).toFixed(2)} MB`
}

export default function Dropzone({ label, name, files, onChange, ...props }: PropTypes) {
    const input = useRef<HTMLInputElement>(null)

    //Databindes the file state to the input value
    useEffect(() => {
        if (input.current) {
            const dataTransfer = new DataTransfer()
            files.forEach(file => dataTransfer.items.add(file))
            input.current.files = dataTransfer.files
        }
    }, [files])

    const onDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
        event.preventDefault()
        onChange([...files, ...Array.from(event.dataTransfer.files)])

        if (input.current) {
            input.current.blur()
        }
    }, [files, onChange])
    const filesUpdated = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        event.preventDefault()
        onChange([...files, ...Array.from(event.target.files ?? [])])
        if (input.current) {
            input.current.blur()
        }
    }, [files, onChange])

    const onDragOver = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault()
        input.current?.focus()
    }

    const onDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault()
        if (input.current) {
            input.current.blur()
        }
    }

    const handleRemove = (file: File) => onChange(files.filter(fileItem => fileItem !== file))
    const handleRemoveAll = () => onChange([])

    return (
        <div className="h-full w-full flex flex-col">
            <div
                onDrop={onDrop}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                className={`
                    w-full relative border-2 border-dashed border-primary p-6 flex justify-center items-center
                    ${styles.uploader}
                `}
            >
                <input
                    ref={input}
                    name={name}
                    onChange={filesUpdated}
                    type="file"
                    multiple
                    aria-label={label}
                    {...props}
                    className={`
                        peer absolute inset-0 w-full h-full opacity-0
                        hover:cursor-pointer
                        ${props.className ?? ''}
                    `}
                />
                <p className="
                    -z-1 transition-[scale] duration-300
                    peer-hover:scale-105
                ">{label}</p>
                <FontAwesomeIcon
                    icon={faUpload}
                    className="
                        -z-1 transition-[scale] duration-300
                        peer-hover:scale-105
                        w-[30px] h-[30px] m-4
                    "
                />
            </div>
            <span className="mt-4 p-[.5em] bg-[color-mix(in_srgb,var(--color-primary),white_15%)]">
                <div
                    className="
                        flex justify-between content-center p-[.5em]
                        [&>p]:w-full [&>p]:text-center
                        [&>p:first-child]:text-left
                        [&>p:last-child]:text-right
                    "
                >
                    <p>Til opplasting: {files.length} {files.length === 1 ? 'fil' : 'filer'}</p>
                    <p>Total størrelse: {byteToUnderstandable(files.reduce((acc, file) => acc + file.size, 0))}</p>
                    <p>
                        <button
                            type="button"
                            className={trashClassName}
                            aria-label="Fjern alle filer"
                            onClick={handleRemoveAll}
                        >
                            <FontAwesomeIcon icon={faTrash} />
                        </button>
                    </p>
                </div>
                <ul className="h-[200px] overflow-y-scroll">
                    {files.map((file, index) => (
                        <li
                            id={`fileInfo${index}`}
                            key={`fileInfo${index}`}
                            className="
                                flex justify-between rounded-round p-[.5em] my-[.3em]
                                bg-[color-mix(in_srgb,var(--color-primary),white_40%)]
                            "
                        >
                            <img
                                src={URL.createObjectURL(file)}
                                alt={file.name}
                                className="size-[40px] min-w-[40px] min-h-[40px] object-contain"
                            />
                            <p className="w-full mx-2">{file.name}</p>
                            <p className="w-full mx-2">{byteToUnderstandable(file.size)}</p>
                            <button
                                type="button"
                                className={trashClassName}
                                aria-label={`Fjern ${file.name}`}
                                onClick={() => handleRemove(file)}
                            >
                                <FontAwesomeIcon icon={faTrash} />
                            </button>
                        </li>
                    ))}
                </ul>
            </span>
        </div>
    )
}
