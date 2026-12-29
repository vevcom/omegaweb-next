'use client'

import { LedgerAccountPaging } from '@/contexts/paging/LedgerAccountPaging'
import { Paging } from '@/components/Paging/Paging'
import { displayAmount } from '@/lib/currency/convert'
import SiteLink from '@/components/SiteLink/SiteLink'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { ledgerAccountLib } from '@/services/ledger/accounts/lib'

export default function LedgerAccountList() {
    return <Paging.Provider
        paging={LedgerAccountPaging}
        startPage={{ page: 0, pageSize: 10 }}
        details={{ accountType: 'GROUP' }}
        serverRenderedData={[]}
    >
        <Paging.EndlessScroll
            paging={LedgerAccountPaging}
            renderer={account =>
                <tr key={account.id}>
                    <td>
                        <SiteLink to={adminRoutes.accounts.account(account)}>{ledgerAccountLib.nameOf(account)}</SiteLink>
                    </td>
                    <td>{displayAmount(account.balance.amount, false)}</td>
                </tr>
            }
            wrapper={children =>
                <table className="ohma-table">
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
                        {children}
                    </tbody>
                </table>
            }
        />
    </Paging.Provider>
}
