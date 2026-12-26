'use client'

import LedgerTransactionDetails, { transactionPurposeNames, transactionStateNames } from './LedgerTransactionDetails'
import PopUp from '@/components/PopUp/PopUp'
import { displayAmount } from '@/lib/currency/convert'
import { displayDate } from '@/lib/dates/displayDate'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'

type Props = {
    transaction: ExpandedLedgerTransaction,
    accountId: number,
}

// Incomplete (PENDING) transactions are shown in italic; terminal-but-unsuccessful (FAILED,
// CANCELED) transactions are struck through. SUCCEEDED is the plain/default style. The detailed
// popup still spells the state out in full.
function stateStyle(state: ExpandedLedgerTransaction['state']) {
    if (state === 'PENDING') return 'italic'
    if (state === 'FAILED' || state === 'CANCELED') return 'line-through'
    return undefined
}

export default function LedgerTransactionRow({ transaction, accountId }: Props) {
    const totalFunds = (
        transaction.ledgerEntries?.reduce((sum, entry) => sum + Math.abs(entry.funds), 0)
        + Math.abs(transaction.payment?.funds ?? 0)
    ) / 2

    const fundsChange = transaction.ledgerEntries.find(entry => entry.ledgerAccountId === accountId)?.funds ?? null

    const description = transaction.description ?? transactionPurposeNames[transaction.purpose]

    const rowClassName = `
        cursor-pointer
        hover:bg-base-300
        has-focus-visible:outline-2 has-focus-visible:outline-primary has-focus-visible:-outline-offset-2
        [&_td]:text-base-content
        [&_b]:text-base-content
        ${stateStyle(transaction.state)}
    `

    const popUpKey = `LedgerTransactionDetails${transaction.id}`
    return <PopUp
        popUpKey={popUpKey}
        customShowButton={open => (
            <tr className={rowClassName} onClick={open}>
                <td>{displayDate(transaction.createdAt)}</td>
                <td>
                    {/* The line through the row does not reach into a button, so it is drawn there too. */}
                    <button
                        type="button"
                        className={`
                            m-0 p-0 border-none bg-transparent outline-none cursor-pointer text-left text-inherit
                            [font:inherit]
                            ${stateStyle(transaction.state)}
                        `}
                        onClick={open}
                        aria-haspopup="dialog"
                        aria-label={`${description}, ${displayDate(transaction.createdAt)}`}
                    >
                        {description}
                    </button>
                </td>
                <td>{transactionStateNames[transaction.state]}</td>
                <td className="text-right"><b>{displayAmount(totalFunds)}</b></td>
                <td className="text-right">
                    <b>{fundsChange !== null ? displayAmount(fundsChange, true, true) : '-'}</b>
                </td>
            </tr>
        )}
    >
        <LedgerTransactionDetails transaction={transaction} accountId={accountId} popUpKey={popUpKey} />
    </PopUp>
}
