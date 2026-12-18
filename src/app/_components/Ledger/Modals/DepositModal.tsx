'use client'

import {
    CreateDepositField,
    CreateDepositShow,
    CreateDepositStep,
    CreateDepositSubmitter,
    CreateDepositValues,
} from './ledgerMovementSubmitters'
import CardPayment from './CardPayment'
import { Form } from '@/components/Form/Declared/Form'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import Checkbox from '@/components/UI/Checkbox'
import useAuthorizer from '@/hooks/useAuthorizer'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { STRIPE_MINIMUM_PAYMENT_AMOUNT } from '@/services/ledger/payments/constants'
import type { LedgerTransactionPaymentMethod } from './LedgerTransactionModal'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    /** The user depositing, who pays at the checkout. */
    paidById: number,
    customerSessionClientSecret?: string,
    availablePaymentMethods?: LedgerTransactionPaymentMethod[],
}

export default function DepositModal({
    ledgerAccountId,
    ownership,
    paidById,
    customerSessionClientSecret,
    availablePaymentMethods = ['STRIPE', 'MANUAL'],
}: Props) {
    const canPayManually = useAuthorizer({ capability: paymentCapabilities.createManual }).authorized
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || canPayManually)
        : availablePaymentMethods
    const chooses = paymentMethods.length > 1

    return <PopUp
        popUpKey="depositModal"
        customShowButton={(open) => <Button onClick={open} color="primary">Sett inn</Button>}
    >
        <div className="w-[min(500px,calc(100svw-3rem))]">
            <h2>Nytt innskudd</h2>
            <CreateDepositSubmitter
                params={{ ledgerAccountId, paidById }}
                authorizerData={{ accounts: [ownership], callerId: paidById }}
                submitText="Sett inn"
                refreshOnSuccess
                closePopUpOnSuccess="depositModal"
                defaultValues={{ funds: STRIPE_MINIMUM_PAYMENT_AMOUNT, provider: paymentMethods[0], manualFees: 0 }}
            >
                <CreateDepositField kind="amount" name="funds" label="Beløp" step={1} required />
                {chooses
                    ? <CreateDepositField kind="provider" name="provider" label="Betal med" providers={paymentMethods} />
                    : <CreateDepositField kind="hidden" name="provider" label="Betal med" />}
                <CreateDepositShow field="provider" is="STRIPE">
                    <CreateDepositValues of={['funds']}>
                        {([funds]) => <CardPayment
                            Step={CreateDepositStep}
                            paymentOf={deposit => deposit.payment}
                            amount={funds}
                            customerSessionClientSecret={customerSessionClientSecret}
                        />}
                    </CreateDepositValues>
                </CreateDepositShow>
                <CreateDepositShow field="provider" is="MANUAL">
                    {chooses && <Form.Text>
                        <Checkbox name="iUseThisWithCare" required>Jeg bruker dette med omhu.</Checkbox>
                    </Form.Text>}
                    <CreateDepositField kind="amount" name="manualFees" label="Avgifter" step={1} min={0} required />
                    {canPayManually && <CreateDepositField kind="optionalText" name="description" label="Kommentar" />}
                </CreateDepositShow>
            </CreateDepositSubmitter>
        </div>
    </PopUp>
}
