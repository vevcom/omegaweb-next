import EmptyRow from './EmptyRow'
import RowLink from './RowLink'
import Table from './Table'
import type { ReactNode } from 'react'
import type { Link } from '@/lib/routes/link'
import type { AppHref } from '@/lib/sites/href'

export default function SimpleTable<T extends string[]>({
    header,
    body,
    links,
    emptyText,
}: {
    header: T,
    body: { [K in keyof T]: ReactNode }[],
    links?: (Link | AppHref)[],
    /** What the table says under its head when it has no rows. */
    emptyText?: string,
}) {
    return <Table>
        <thead>
            <tr>
                {header.map((item, i) => <th key={i}>{item}</th>)}
            </tr>
        </thead>
        <tbody>
            {emptyText && body.length === 0 && <EmptyRow columns={header.length}>{emptyText}</EmptyRow>}
            {body.map((row, i) => <tr key={i} className={links ? 'relative' : undefined}>
                {row.map((item, j) => <td key={j}>
                    {links && j === 0 ? <RowLink href={links[i]}>{item}</RowLink> : item}
                </td>)}
            </tr>)}
        </tbody>
    </Table>
}
