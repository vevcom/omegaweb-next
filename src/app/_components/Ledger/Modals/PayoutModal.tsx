'use client'

import { CreatePayoutField, CreatePayoutSubmitter } from './ledgerMovementSubmitters'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
}

export default function PayoutModal({ ledgerAccountId, ownership }: Props) {
    return <PopUp
        popUpKey="payoutModal"
        customShowButton={(open) => <Button onClick={open} color="primary">Registrer utbetaling</Button>}
    >
        <div className="w-[min(500px,calc(100svw-3rem))]">
            <h2>Ny utbetaling</h2>
            <CreatePayoutSubmitter
                params={{ ledgerAccountId }}
                authorizerData={{ accounts: [ownership] }}
                submitText="Registrer utbetaling"
                refreshOnSuccess
                closePopUpOnSuccess="payoutModal"
                defaultValues={{ funds: 0, fees: 0 }}
            >
                <CreatePayoutField kind="amount" name="funds" label="Beløp" step={1} min={0} required />
                <CreatePayoutField kind="amount" name="fees" label="Avgifter" step={1} min={0} required />
                <CreatePayoutField kind="optionalText" name="description" label="Kommentar" />
            </CreatePayoutSubmitter>
        </div>
    </PopUp>
}
