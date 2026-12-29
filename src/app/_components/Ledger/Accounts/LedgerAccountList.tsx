'use client'

import { LedgerAccountPaging } from '@/contexts/paging/LedgerAccountPaging'
import { Paging } from '@/components/Paging/Paging'
import { displayAmount } from '@/lib/currency/convert'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import { ledgerAccountName } from '@/services/ledger/accounts/ledgerAccountName'
import Table from '@/components/Table/Table'

export default function LedgerAccountList() {
    return <Paging.Provider
        paging={LedgerAccountPaging}
        startPage={{ page: 0, pageSize: 10 }}
        details={{ accountType: 'GROUP' }}
        serverRenderedData={[]}
    >
        <Table>
            <thead>
                <tr>
                    <th>Navn</th>
                    <th>Saldo</th>
                </tr>
            </thead>
            <tbody className="
                [&_td]:text-base-content
                [&_a]:text-primary
            ">
                <Paging.EndlessScroll
                    paging={LedgerAccountPaging}
                    columns={2}
                    emptyText="Ingen gruppekontoer ennå."
                    renderer={account =>
                        <tr key={account.id}>
                            <td>
                                <SiteLink href={appHref(`/admin/accounts/${account.id}`)}>
                                    {ledgerAccountName(account)}
                                </SiteLink>
                            </td>
                            <td>{displayAmount(account.balance.amount, false)}</td>
                        </tr>
                    }
                />
            </tbody>
        </Table>
    </Paging.Provider>
}
