'use client'

import LedgerTransactionRow from './LedgerTransactionRow'
import LedgerTransactionTable from './LedgerTransactionTable'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { LedgerTransactionPaging } from '@/contexts/paging/LedgerTransactionPaging'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    accountId: number,
    ownership: LedgerAccountOwnership,
}

export default function TransactionList({ accountId, ownership }: Props) {
    const pickText = usePickText()

    return <Paging.Provider
        paging={PagingContext.bind(LedgerTransactionPaging, { authorizerData: { accounts: [ownership] } })}
        startPage={{ page: 0, pageSize: 10 }}
        details={{ accountId }} serverRenderedData={[]}
    >
        <Paging.Empty paging={LedgerTransactionPaging}>
            <p className="text-base-content">{pickText(texts.noTransactions)}</p>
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
