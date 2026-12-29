import Table from '@/components/Table/Table'
import type { ReactNode } from 'react'

export const emptyTransactionsText = 'Her var det tomt! Hva med å ta seg en tur innom Kiogeskabet?'

type Props = {
    children: ReactNode,
}

export default function LedgerTransactionTable({ children }: Props) {
    return <Table>
        <thead>
            <tr>
                <th>Dato</th>
                <th>Beskrivelse</th>
                <th>Status</th>
                <th>Beløp</th>
                <th>Saldoendring</th>
            </tr>
        </thead>
        <tbody>
            {children}
        </tbody>
    </Table>
}
