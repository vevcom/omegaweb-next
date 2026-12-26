'use client'

import LedgerTransactionDetails, { transactionPurposeNames, transactionStateNames } from './LedgerTransactionDetails'
import PopUp from '@/components/PopUp/PopUp'
import { displayAmount } from '@/lib/currency/convert'
import { displayDate } from '@/lib/dates/displayDate'
import { useRef } from 'react'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'

type Props = {
    transaction: ExpandedLedgerTransaction,
    accountId: number,
}

// Incomplete (PENDING) transactions are shown in italic; terminal-but-unsuccessful (FAILED,
// CANCELED) transactions are struck through. SUCCEEDED is the plain/default style. The detailed
// popup still spells the state out in full. A line does not reach into a button by itself.
function stateStyle(state: ExpandedLedgerTransaction['state']) {
    if (state === 'PENDING') return 'italic'
    if (state === 'FAILED' || state === 'CANCELED') return 'line-through [&_button]:line-through'
    return undefined
}

export default function LedgerTransactionRow({ transaction, accountId }: Props) {
    const buttonRef = useRef<HTMLButtonElement>(null)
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
            <tr
                className={rowClassName}
                onClick={() => {
                    // Given back as the details close, also after a press beside the button.
                    buttonRef.current?.focus({ preventScroll: true })
                    open()
                }}
            >
                <td>{displayDate(transaction.createdAt)}</td>
                <td>
                    {/* For the keyboard and a screen reader. The row hears the press, as it does one beside the button. */}
                    <button
                        ref={buttonRef}
                        type="button"
                        className="cursor-pointer text-left outline-none"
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
