'use client'
import { ConnectShopToLedgerField, ConnectShopToLedgerSubmitter } from '@/app/(omegaweb)/shop/shopSubmitters'
import type { LedgerAccount } from '@/prisma-generated-pn-types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'
import type { ExtendedShop } from '@/services/shop/shop/types'

export default function ConnectShopToLedgerForm({
    shop,
    ledgerAccounts,
}: {
    shop: Pick<ExtendedShop, 'id' | 'ledgerAccountId' | 'visibility'>,
    ledgerAccounts: (Pick<LedgerAccount, 'id' | 'name'> & { ownership: LedgerAccountOwnership })[],
}) {
    if (ledgerAccounts.length === 0) return <p>Du har ingen gruppekontoer å knytte butikken til.</p>

    return <ConnectShopToLedgerSubmitter
        params={{ shopId: shop.id }}
        authorizerData={{ visibility: shop.visibility, accounts: ledgerAccounts.map(account => account.ownership) }}
        defaultValues={shop.ledgerAccountId === null ? {} : { ledgerAccountId: shop.ledgerAccountId }}
        submitText="Knytt til konto"
        refreshOnSuccess
        closePopUpOnSuccess="shopSettings"
    >
        <ConnectShopToLedgerField
            kind="select"
            name="ledgerAccountId"
            label="Konto"
            options={ledgerAccounts.map(account => ({
                label: account.name ?? `Konto ${account.id}`,
                value: account.id,
            }))}
        />
    </ConnectShopToLedgerSubmitter>
}
