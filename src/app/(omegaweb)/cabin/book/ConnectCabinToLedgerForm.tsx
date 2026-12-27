import { ConnectCabinToLedgerSubmitter } from './CabinBookingSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { ledgerAccountName } from '@/services/ledger/accounts/ledgerAccountName'
import type { LedgerAccount } from '@/prisma-generated-pn-types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

export default function ConnectCabinToLedgerForm({
    ledgerAccount,
    ledgerAccounts,
}: {
    ledgerAccount: Pick<LedgerAccount, 'id' | 'name'> | null,
    ledgerAccounts: (Pick<LedgerAccount, 'id' | 'name'> & { ownership: LedgerAccountOwnership })[],
}) {
    const connect = Submitter.bind(ConnectCabinToLedgerSubmitter, {
        authorizerData: { accounts: ledgerAccounts.map(account => account.ownership) },
    })

    return <Form.Allowed submitter={connect}>
        <SettingsHeaderItemPopUp scale={30} popUpKey="cabinSettings" ariaLabel="Konto for hytta">
            <p>
                Konto: {ledgerAccount
                    ? ledgerAccountName(ledgerAccount)
                    : 'ingen. Hytta kan ikke bookes før den er knyttet til en konto.'}
            </p>
            {ledgerAccounts.length === 0
                ? <p>Du har ingen gruppekontoer å knytte hytta til.</p>
                : <Form.Form
                    submitter={connect}
                    defaultValues={ledgerAccount === null ? {} : { ledgerAccountId: ledgerAccount.id }}
                    submitText="Knytt til konto"
                    refreshOnSuccess
                    closePopUpOnSuccess="cabinSettings"
                    props={{ ledgerAccounts }}
                />}
        </SettingsHeaderItemPopUp>
    </Form.Allowed>
}
