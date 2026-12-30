import EmptyText from '@/components/UI/EmptyText'
import type { ReactNode } from 'react'

/** The one row of a table with nothing in it, as wide as its columns. */
export default function EmptyRow({ columns, children }: { columns: number, children: ReactNode }) {
    return <tr>
        <td colSpan={columns} className="p-0!"><EmptyText>{children}</EmptyText></td>
    </tr>
}
