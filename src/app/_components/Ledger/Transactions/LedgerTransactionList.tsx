'use client'

import LedgerTransactionRow from './LedgerTransactionRow'
import LedgerTransactionTable, { emptyTransactionsText } from './LedgerTransactionTable'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import { LedgerTransactionPagingProvider, LedgerTransactionPagingContext } from '@/contexts/paging/LedgerTransactionPaging'
import { useContext } from 'react'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    accountId: number,
    ownership: LedgerAccountOwnership,
}

function EmptyState() {
    const context = useContext(LedgerTransactionPagingContext)
    if (!context) throw new Error('Ingen kontekst')

    if (!context.state.allLoaded || context.state.data.length > 0) return null

    return <p className="text-base-content">{emptyTransactionsText}</p>
}

export default function TransactionList({ accountId, ownership }: Props) {
    return <LedgerTransactionPagingProvider
        startPage={{ page: 0, pageSize: 10 }}
        details={{ accountId }} serverRenderedData={[]}
        authorizerData={{ accounts: [ownership] }}
    >
        <EmptyState />
        <EndlessScroll
            pagingContext={LedgerTransactionPagingContext}
            renderer={
                transaction => <LedgerTransactionRow
                    key={transaction.id}
                    accountId={accountId}
                    transaction={transaction}
                />
            }
            wrapper={children => <LedgerTransactionTable>{children}</LedgerTransactionTable>}
        />
    </LedgerTransactionPagingProvider>
}
