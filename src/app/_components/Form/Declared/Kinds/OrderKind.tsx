'use client'
import { defineKind } from './kind'
import ReorderableList from '@/components/UI/ReorderableList'
import { useMemo } from 'react'
import type { ControlledBinding } from './kind'
import type { CSSProperties, ReactNode } from 'react'

const NONE: number[] = []

/**
 * The order of things that have no fields of their own, written as their ids from first to last
 * and dragged into place by each one's handle. `renderItem` draws the thing of an id and places the
 * handle. Given `shown`, only those ids are drawn, and the others keep their places in the order. A
 * drop leaves the field, so a form that saves itself saves the order at once.
 */
export const orderKind = defineKind.controlled<{ writes: number[], props: OrderProps }>(NONE, OrderInput)

type OrderProps = {
    renderItem: (id: number, extras: { handle: ReactNode, index: number }) => ReactNode,
    className?: string,
    itemClassName?: string,
    itemStyle?: CSSProperties,
    shown?: readonly number[],
}

function OrderInput({ field, renderItem, className, itemClassName, itemStyle, shown }: {
    label: string,
    field: ControlledBinding<number[]>,
} & OrderProps) {
    // The same lists until the order changes, since the reorderable list starts over when it is given another.
    const ids = useMemo(() => (Array.isArray(field.value) ? field.value.filter(isId) : NONE), [field.value])
    const drawn = useMemo(() => {
        if (!shown) return ids
        const isShown = new Set(shown)
        return ids.filter(id => isShown.has(id))
    }, [ids, shown])

    return <ReorderableList
        items={drawn}
        getId={id => id}
        onReorder={order => {
            field.set(withUndrawnInPlace(ids, drawn, order))
            field.leave()
        }}
        renderItem={renderItem}
        className={className}
        itemClassName={itemClassName}
        itemStyle={itemStyle}
    />
}

function isId(value: unknown): value is number {
    return typeof value === 'number'
}

/** The whole order, with the ids drawn in the order they were dropped in, in the places they held. */
function withUndrawnInPlace(ids: number[], drawn: number[], dropped: number[]) {
    const isDrawn = new Set(drawn)
    let next = 0
    return ids.map(id => (isDrawn.has(id) ? dropped[next++] : id))
}
