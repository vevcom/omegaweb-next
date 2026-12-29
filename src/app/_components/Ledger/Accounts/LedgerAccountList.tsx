'use client'

import { texts } from './texts'
import { usePickText } from '#pickText'
import { LedgerAccountPaging } from '@/contexts/paging/LedgerAccountPaging'
import { Paging } from '@/components/Paging/Paging'
import { displayAmount } from '@/lib/currency/convert'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'

export default function LedgerAccountList() {
    const pickText = usePickText()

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
                    <td><SiteLink href={appHref(`/admin/accounts/${account.id}`)}>{account.name}</SiteLink></td>
                    <td>{displayAmount(account.balance.amount, false)}</td>
                </tr>
            }
            wrapper={children =>
                <table className="ohma-table">
                    <thead>
                        <tr>
                            <th>{pickText(texts.name)}</th>
                            <th>{pickText(texts.balance)}</th>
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
