'use client'
import { ConnectShopToLedgerSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { LedgerAccount } from '@/prisma-generated-pn-types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'
import type { ExtendedShop } from '@/services/shop/shop/types'

export default function ConnectShopToLedgerForm({
    shop,
    ledgerAccounts,
}: {
    shop: Pick<ExtendedShop, 'id' | 'ledgerAccountId' | 'ledgerAccount' | 'visibility'>,
    ledgerAccounts: (Pick<LedgerAccount, 'id' | 'name'> & { ownership: LedgerAccountOwnership })[],
}) {
    const authorizerData = { visibility: shop.visibility, accounts: ledgerAccounts.map(account => account.ownership) }

    return <Form.Allowed submitter={Submitter.bind(ConnectShopToLedgerSubmitter, { authorizerData })}>
        <p>
            Konto: {shop.ledgerAccount
                ? (shop.ledgerAccount.name ?? `Konto ${shop.ledgerAccount.id}`)
                : 'ingen. Kjøp fungerer ikke før butikken er knyttet til en konto.'}
        </p>
        {ledgerAccounts.length === 0
            ? <p>Du har ingen gruppekontoer å knytte butikken til.</p>
            : <Form.Form
                submitter={Submitter.bind(ConnectShopToLedgerSubmitter, {
                    params: { shopId: shop.id },
                    authorizerData,
                })}
                defaultValues={shop.ledgerAccountId === null ? {} : { ledgerAccountId: shop.ledgerAccountId }}
                submitText="Knytt til konto"
                refreshOnSuccess
                closePopUpOnSuccess="shopSettings"
                props={{ ledgerAccounts }}
            />}
    </Form.Allowed>
}
