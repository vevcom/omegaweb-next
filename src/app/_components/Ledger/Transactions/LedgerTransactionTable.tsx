import { texts } from './texts'
import { usePickText } from '#pickText'
import type { ReactNode } from 'react'

type Props = {
    children: ReactNode,
}

export default function LedgerTransactionTable({ children }: Props) {
    const pickText = usePickText()

    return <table className="ohma-table">
        <thead>
            <tr>
                <th>{pickText(texts.date)}</th>
                <th>{pickText(texts.description)}</th>
                <th>{pickText(texts.status)}</th>
                <th>{pickText(texts.amount)}</th>
                <th>{pickText(texts.balanceChange)}</th>
            </tr>
        </thead>
        <tbody>
            {children}
        </tbody>
    </table>
}
