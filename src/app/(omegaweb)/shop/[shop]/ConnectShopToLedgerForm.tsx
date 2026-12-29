'use client'
import { usePickText } from '#pickText'
import { ConnectShopToLedgerSubmitter } from '@/app/(omegaweb)/shop/ShopSubmitters'
import { texts } from '@/app/(omegaweb)/shop/texts'
import { Form } from '@/components/Form/Form'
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
    const pickText = usePickText()
    const connect = Submitter.bind(ConnectShopToLedgerSubmitter, {
        authorizerData: { visibility: shop.visibility, accounts: ledgerAccounts.map(account => account.ownership) },
    })

    return <Form.Allowed submitter={connect}>
        <p>
            Konto: {shop.ledgerAccount
                ? (shop.ledgerAccount.name ?? `Konto ${shop.ledgerAccount.id}`)
                : 'ingen. Kjøp fungerer ikke før butikken er knyttet til en konto.'}
        </p>
        {ledgerAccounts.length === 0
            ? <p>{pickText(texts.noGroupAccounts)}</p>
            : <Form.Form
                submitter={Submitter.bind(connect, { params: { shopId: shop.id } })}
                defaultValues={shop.ledgerAccountId === null ? {} : { ledgerAccountId: shop.ledgerAccountId }}
                submitText={texts.connectToAccount}
                refreshOnSuccess
                closePopUpOnSuccess="shopSettings"
                props={{ ledgerAccounts }}
            />}
    </Form.Allowed>
}
