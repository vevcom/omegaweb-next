'use client'
import { useGeneration, useOwnStore } from './Field'
import { RowContext, useResolvedPath } from './rowContext'
import { usePickText } from '#pickText'
import Button from '@/components/UI/Button'
import ReorderableList from '@/components/UI/ReorderableList'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { useCallback, useContext, useLayoutEffect, useSyncExternalStore } from 'react'
import type { FormStore } from './formStore'
import type { ListPathsOf, RowOf, ValueAt } from './pathTypes'
import type { LanguageText } from '@/lib/languages'
import type { Context, ReactNode } from 'react'

/**
 * The list of one submitter. Its children are one row, declared once, whose names are written with
 * no index and resolved to the row they are rendered in. Each row is rendered under a key of its
 * own, so a row keeps what is typed in it when one above it is taken out. With `addText` it offers
 * to add a row that starts as `newRow`. A reorderable list binds `ReorderableList`, and a row places
 * its handle, which it reads with `Form.useRow`. With `namedBy`, an error of a row whose field is not
 * shown, and so is shown above the list, says which row it is about by that key of the row.
 */
export function makeList(OwnStoreContext: Context<FormStore | null>) {
    return function List({ name, newRow, addText, reorderable, namedBy, className, after, children }: AnyListProps) {
        const pickText = usePickText()
        const store = useOwnStore(OwnStoreContext, `The list "${name}"`)
        const path = useResolvedPath(name)
        const outer = useContext(RowContext)?.rows ?? []
        const generation = useGeneration(store)
        useLayoutEffect(() => store.mount(path, [], 'own'), [store, path, generation])
        useLayoutEffect(() => (namedBy === undefined ? undefined : store.nameRows(path, namedBy)), [store, path, namedBy])
        const subscribe = useCallback((listener: () => void) => store.subscribeToField(path, listener), [store, path])
        const keys = useSyncExternalStore(subscribe, () => store.keys(path), () => store.keys(path))

        const row = (key: number, index: number, handle: ReactNode) => <RowContext.Provider key={key} value={{
            rows: [...outer, { list: name, path: `${path}.${index}` }],
            index,
            count: keys.length,
            remove: () => store.removeRow(path, index),
            handle,
        }}>{children}</RowContext.Provider>

        return <>
            <div>
                {reorderable
                    ? <ReorderableList
                        items={keys}
                        getId={key => key}
                        onReorder={order => store.moveRows(path, order)}
                        className={className}
                        renderItem={(key, { handle, index }) => row(key, index, handle)}
                    />
                    : <div className={className}>{keys.map((key, index) => row(key, index, null))}</div>}
                {after}
            </div>
            {addText && newRow !== undefined && <Button
                type="button"
                color="neutral"
                onClick={() => store.addRow(path, newRow)}
                className="self-start w-auto! m-0!"
            >
                <FontAwesomeIcon icon={faPlus} /> {pickText(addText)}
            </Button>}
        </>
    }
}

/**
 * The list of a schema: `name` is a name whose value is a list of objects, `newRow` a row of it and
 * `namedBy` a key of the row that holds words.
 */
export type ListOf<Input> = <Name extends ListPathsOf<Input>>(props: {
    name: Name,
    newRow?: RowOf<ValueAt<Input, Name>>,
    namedBy?: WordKeysOf<RowOf<ValueAt<Input, Name>>>,
} & ListLayout) => ReactNode

type ListLayout = {
    /** The text of the button that adds a row. Without it the list offers none. */
    addText?: LanguageText,
    reorderable?: boolean,
    className?: string,
    /** What is shown after the rows and before the button that adds one. */
    after?: ReactNode,
    children: ReactNode,
}

type AnyListProps = { name: string, newRow?: unknown, namedBy?: string } & ListLayout

type WordKeysOf<Row> = { [Key in keyof Row & string]: Row[Key] extends string ? Key : never }[keyof Row & string]
