'use client'

import LedgerTransactionRow from './LedgerTransactionRow'
import LedgerTransactionTable, { emptyTransactionsText } from './LedgerTransactionTable'
import { LedgerTransactionPaging } from '@/contexts/paging/LedgerTransactionPaging'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    accountId: number,
    ownership: LedgerAccountOwnership,
}

export default function TransactionList({ accountId, ownership }: Props) {
    return <Paging.Provider
        paging={PagingContext.bind(LedgerTransactionPaging, { authorizerData: { accounts: [ownership] } })}
        startPage={{ page: 0, pageSize: 10 }}
        details={{ accountId }} serverRenderedData={[]}
    >
        <Paging.Empty paging={LedgerTransactionPaging}>
            <p className="text-base-content">{emptyTransactionsText}</p>
        </Paging.Empty>
        <Paging.EndlessScroll
            paging={LedgerTransactionPaging}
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
