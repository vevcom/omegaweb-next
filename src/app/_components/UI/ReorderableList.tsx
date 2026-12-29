'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Reorder, useDragControls } from 'framer-motion'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGripVertical } from '@fortawesome/free-solid-svg-icons'
import { useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'

type ItemPropTypes<Item> = {
    item: Item,
    index: number,
    className?: string,
    onDragEnd: () => void,
    renderItem: (item: Item, extras: { handle: ReactNode, index: number }) => ReactNode,
}

function ReorderableItem<Item>({
    item,
    index,
    className,
    onDragEnd,
    renderItem,
}: ItemPropTypes<Item>) {
    const pickText = usePickText()
    const dragControls = useDragControls()

    const handle = (
        <span
            className="
                flex items-center justify-center size-6 rounded-[var(--gap)] text-base-content/80 cursor-grab touch-none
                select-none transition-colors duration-300
                hover:bg-base-300 hover:text-base-content
                active:cursor-grabbing
            "
            aria-label={pickText(texts.dragToMove)}
            onPointerDown={(event: PointerEvent) => dragControls.start(event)}
        >
            <FontAwesomeIcon icon={faGripVertical} />
        </span>
    )

    return (
        <Reorder.Item
            as="div"
            value={item}
            dragListener={false}
            dragControls={dragControls}
            onDragEnd={onDragEnd}
            whileDrag={{ scale: 1.01, boxShadow: '0 8px 20px rgba(0, 0, 0, 0.35)' }}
            className={`
                relative
                ${className ?? ''}
            `}
        >
            {renderItem(item, { handle, index })}
        </Reorder.Item>
    )
}

type PropTypes<Item> = {
    items: Item[],
    getId: (item: Item) => number,
    /** Renders an item. Place `handle` where the item is dragged from. */
    renderItem: (item: Item, extras: { handle: ReactNode, index: number }) => ReactNode,
    className?: string,
    itemClassName?: string,
    /**
     * Takes the new order, given as every item's id from first to last, when an item is dropped. The list
     * then shows the items it is given, which the holder may have kept as they were.
     */
    onReorder: (ids: number[]) => void,
}

/** A list reordered by dragging each item's handle, which hands the order to whoever holds the items. */
export default function ReorderableList<Item>({
    items,
    getId,
    renderItem,
    className,
    itemClassName,
    onReorder,
}: PropTypes<Item>) {
    const [order, setOrder] = useState(items)
    const [prevItems, setPrevItems] = useState(items)

    if (prevItems !== items) {
        setPrevItems(items)
        setOrder(items)
    }

    const commitOrder = () => {
        const ids = order.map(getId)
        if (ids.every((id, index) => id === getId(items[index]))) return

        onReorder(ids)
        // A holder that refuses the order at once keeps the very items it gave, which would leave the drop shown.
        setOrder(items)
    }

    return (
        <Reorder.Group
            as="div"
            axis="y"
            values={order}
            onReorder={setOrder}
            className={className}
        >
            {order.map((item, index) => (
                <ReorderableItem
                    key={getId(item)}
                    item={item}
                    index={index}
                    className={itemClassName}
                    onDragEnd={commitOrder}
                    renderItem={renderItem}
                />
            ))}
        </Reorder.Group>
    )
}
