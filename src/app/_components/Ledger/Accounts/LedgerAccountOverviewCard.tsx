import LedgerAccountBalance from './LedgerAccountBalance'
import LedgerAccountFreezeButton from './LedgerAccountFreezeButton'
import { texts } from './texts'
import Card from '@/components/UI/Card'
import PickedText from '@/components/UI/PickedText'
import DepositModal from '@/components/Ledger/Modals/DepositModal'
import PayoutModal from '@/components/Ledger/Modals/PayoutModal'
import { stripeCustomerServerCapabilities } from '@/capabilities/stripeCustomers/serverCapabilities'
import { withFallback, withPageSession } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faWarning } from '@fortawesome/free-solid-svg-icons'
import type { Balance, ExpandedLedgerAccount } from '@/services/ledger/accounts/types'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'

type Props = {
    ledgerAccount: ExpandedLedgerAccount,
    balance: Balance,
    showFees?: boolean,
    // Restricts the deposit methods offered. Used by the admin accounts page, where a Stripe
    // checkout would incorrectly charge the viewing admin's own card rather than the viewed
    // account's owner.
    depositPaymentMethods?: PaymentProvider[],
    allowed: AllowedCapabilities<'deposit' | 'payout' | 'payManually' | 'freeze'>,
}

export default async function LedgerAccountOverview({
    showFees,
    ledgerAccount,
    balance,
    depositPaymentMethods,
    allowed,
}: Props) {
    const stripeAvailable = depositPaymentMethods === undefined || depositPaymentMethods.includes('STRIPE')
    const { customerSessionClientSecret, depositorId } = await withPageSession(async ({ user }) => ({
        customerSessionClientSecret: allowed.deposit.authorized && stripeAvailable && user
            ? await customerSessionClientSecretOf(user.id)
            : undefined,
        depositorId: user?.id,
    }))
    // A manual payment takes an authorizer of its own: a deposit offering no other way to pay needs it, and
    // so does every payout, which is always one.
    const mayDeposit = allowed.deposit.authorized && (stripeAvailable || allowed.payManually.authorized)
    const mayPayout = allowed.payout.authorized && allowed.payManually.authorized

    return <Card className="text-base-content">
        <h2 className="text-base-content"><PickedText>{texts.accountOverview}</PickedText></h2>
        <LedgerAccountBalance balance={balance} showFees={showFees} />
        {
            ledgerAccount.frozen &&
            <p className="text-error">
                <FontAwesomeIcon icon={faWarning}/> <PickedText>{texts.accountIsFrozen}</PickedText>
            </p>
        }
        {/* The freeze button is a form with room for an error message under it, so the plain
            buttons get the same room to keep them from stretching to its height. */}
        <div className="
            mt-6 flex flex-row
            [&>button]:mb-[calc(var(--gap)+1.15em+3px)]
        ">
            {
                mayDeposit && depositorId !== undefined &&
                <DepositModal
                    ledgerAccountId={ledgerAccount.id}
                    ownership={ledgerAccount.ownership}
                    paidById={depositorId}
                    customerSessionClientSecret={customerSessionClientSecret}
                    availablePaymentMethods={depositPaymentMethods}
                />
            }
            { mayPayout && <PayoutModal ledgerAccountId={ledgerAccount.id} ownership={ledgerAccount.ownership} /> }
            {
                allowed.freeze.authorized &&
                <LedgerAccountFreezeButton ledgerAccount={ledgerAccount} className="ml-auto" />
            }
        </div>
    </Card>
}

async function customerSessionClientSecretOf(userId: number) {
    const customerSession = await withFallback(stripeCustomerServerCapabilities.createSession({ params: { userId } }), null)
    return customerSession?.customerSessionClientSecret
}
