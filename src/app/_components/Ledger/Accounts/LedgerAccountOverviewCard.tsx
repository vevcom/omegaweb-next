import LedgerAccountBalance from './LedgerAccountBalance'
import LedgerAccountFreezeButton from './LedgerAccountFreezeButton'
import Card from '@/components/UI/Card'
import DepositModal from '@/components/Ledger/Modals/DepositModal'
import PayoutModal from '@/components/Ledger/Modals/PayoutModal'
import { createStripeCustomerSessionAction } from '@/services/stripeCustomers/actions'
import { ServerSession } from '@/auth/session/ServerSession'
import { withPageSession } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faWarning } from '@fortawesome/free-solid-svg-icons'
import type { ExpandedLedgerAccount } from '@/services/ledger/accounts/types'
import type { LedgerTransactionPaymentMethod } from '@/components/Ledger/Modals/LedgerTransactionModal'
import type { Capabilities } from '@/auth/authorizer/capabilities'

type Props = {
    ledgerAccount: ExpandedLedgerAccount,
    showFees?: boolean,
    // Restricts the deposit methods offered. Used by the admin accounts page, where a Stripe
    // checkout would incorrectly charge the viewing admin's own card rather than the viewed
    // account's owner.
    depositPaymentMethods?: LedgerTransactionPaymentMethod[],
    capabilities: Capabilities<'canDeposit' | 'canPayout' | 'canPayManually' | 'canFreeze'>,
}

const getCustomerSessionClientSecret = async () => {
    const { user } = await ServerSession.fromNextAuth()

    if (!user) {
        return undefined
    }

    const customerSessionResult = await createStripeCustomerSessionAction({ params: { userId: user.id } })
    if (!customerSessionResult.success) {
        return undefined
    }

    return customerSessionResult.data.customerSessionClientSecret
}

export default async function LedgerAccountOverview({
    showFees,
    ledgerAccount,
    depositPaymentMethods,
    capabilities,
}: Props) {
    const stripeAvailable = depositPaymentMethods === undefined || depositPaymentMethods.includes('STRIPE')
    const customerSessionClientSecret = capabilities.canDeposit.authorized && stripeAvailable
        ? await getCustomerSessionClientSecret()
        : undefined
    const depositorId = await withPageSession(({ user }) => user?.id)
    // A manual payment takes a rule of its own: a deposit offering no other way to pay needs it, and
    // so does every payout, which is always one.
    const mayDeposit = capabilities.canDeposit.authorized && (stripeAvailable || capabilities.canPayManually.authorized)
    const mayPayout = capabilities.canPayout.authorized && capabilities.canPayManually.authorized

    return <Card className="text-base-content">
        <h2 className="text-base-content">Kontooversikt</h2>
        <LedgerAccountBalance ledgerAccountId={ledgerAccount.id} showFees={showFees} />
        {
            ledgerAccount.frozen &&
            <p className="text-error">
                <FontAwesomeIcon icon={faWarning}/> Kontoen er fryst, så ingen transaksjoner kan utføres.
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
                capabilities.canFreeze.authorized &&
                <LedgerAccountFreezeButton ledgerAccount={ledgerAccount} className="ml-auto" />
            }
        </div>
    </Card>
}
