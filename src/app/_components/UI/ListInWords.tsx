import type { ReactNode } from 'react'

/** The items as a sentence lists them, "A, B og C", for items that are more than text, such as links. */
export default function ListInWords({ items }: { items: ReactNode[] }) {
    return new Intl.ListFormat('nb').formatToParts(Array.from(items.keys(), String))
        .map(({ type, value }) => (type === 'element' ? items[Number(value)] : value))
}
