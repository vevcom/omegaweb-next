'use client'

import { CreatePayoutSubmitter } from './LedgerMovementSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
            <Form.Form
                submitter={Submitter.bind(CreatePayoutSubmitter, {
                    params: { ledgerAccountId },
                    authorizerData: { accounts: [ownership] },
                })}
                submitText="Registrer utbetaling"
                refreshOnSuccess
                closePopUpOnSuccess="payoutModal"
                defaultValues={{ funds: 0, fees: 0 }}
            />
        </div>
    </PopUp>
}
