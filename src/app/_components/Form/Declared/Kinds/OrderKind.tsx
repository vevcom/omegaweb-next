'use client'
import { defineKind } from './kind'
import ReorderableList from '@/components/UI/ReorderableList'
import { useMemo } from 'react'
import type { FieldBinding } from './kind'
import type { ReactNode } from 'react'

const NONE: number[] = []

/**
 * The order of things that have no fields of their own, written as their ids from first to last
 * and dragged into place by each one's handle. `renderItem` draws the thing of an id and places the
 * handle. A drop leaves the field, so a form that saves itself saves the order at once.
 */
export const orderKind = defineKind<{ writes: number[], props: OrderProps }>(NONE, OrderInput)

type OrderProps = {
    renderItem: (id: number, extras: { handle: ReactNode, index: number }) => ReactNode,
    className?: string,
    itemClassName?: string,
}

function OrderInput({ field, renderItem, className, itemClassName }: {
    label: string,
    field: FieldBinding<number[]>,
} & OrderProps) {
    // The same list until the order changes, since the reorderable list starts over when it is given another.
    const ids = useMemo(() => (Array.isArray(field.value) ? field.value.filter(isId) : NONE), [field.value])

    return <ReorderableList
        items={ids}
        getId={id => id}
        onReorder={order => {
            field.set(order)
            field.leave()
        }}
        renderItem={renderItem}
        className={className}
        itemClassName={itemClassName}
    />
}

function isId(value: unknown): value is number {
    return typeof value === 'number'
}
