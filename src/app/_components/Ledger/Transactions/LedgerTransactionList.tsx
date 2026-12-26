'use client'

import LedgerTransactionRow from './LedgerTransactionRow'
import LedgerTransactionTable, { emptyTransactionsText } from './LedgerTransactionTable'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import { LedgerTransactionPaging } from '@/contexts/paging/LedgerTransactionPaging'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import { useContext } from 'react'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    accountId: number,
    ownership: LedgerAccountOwnership,
}

function EmptyState() {
    const context = useContext(LedgerTransactionPaging.Context)
    if (!context) throw new Error('Ingen kontekst')

    if (!context.state.allLoaded || context.state.data.length > 0) return null

    return <p className="text-base-content">{emptyTransactionsText}</p>
}

export default function TransactionList({ accountId, ownership }: Props) {
    return <Paging.Provider
        paging={PagingContext.bind(LedgerTransactionPaging, { authorizerData: { accounts: [ownership] } })}
        startPage={{ page: 0, pageSize: 10 }}
        details={{ accountId }} serverRenderedData={[]}
    >
        <EmptyState />
        <EndlessScroll
            pagingContext={LedgerTransactionPaging.Context}
            renderer={
                transaction => <LedgerTransactionRow
                    key={transaction.id}
                    accountId={accountId}
                    transaction={transaction}
                />
            }
            wrapper={children => <LedgerTransactionTable>{children}</LedgerTransactionTable>}
        />
    </Paging.Provider>
}
