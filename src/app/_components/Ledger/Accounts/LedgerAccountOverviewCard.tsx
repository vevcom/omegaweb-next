import LedgerAccountBalance from './LedgerAccountBalance'
import LedgerAccountCard from './LedgerAccountCard'
import LedgerAccountFreezeButton from './LedgerAccountFreezeButton'
import DepositModal from '@/components/Ledger/Modals/DepositModal'
import PayoutModal from '@/components/Ledger/Modals/PayoutModal'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import { withFallback, withPageSession } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faWarning } from '@fortawesome/free-solid-svg-icons'
import type { LedgerAccount } from '@/prisma-generated-pn-types'
import type { LedgerTransactionPaymentMethod } from '@/components/Ledger/Modals/LedgerTransactionModal'
import type { Capabilities } from '@/auth/authorizer/capabilities'
import type { Balance } from '@/services/ledger/accounts/types'

type Props = {
    ledgerAccount: LedgerAccount,
    balance: Balance,
    showFees?: boolean,
    // Restricts the deposit methods offered. Used by the admin accounts page, where a Stripe
    // checkout would incorrectly charge the viewing admin's own card rather than the viewed
    // account's owner.
    depositPaymentMethods?: LedgerTransactionPaymentMethod[],
    capabilities: Capabilities<'canDeposit' | 'canPayout' | 'canFreeze'>,
}

const getCustomerSessionClientSecret = () => withPageSession(async ({ user }) => {
    if (!user) {
        return undefined
    }

    const customerSession = await withFallback(
        stripeCustomerOperations.createSession({ params: { userId: user.id } }),
        null,
    )
    return customerSession?.customerSessionClientSecret
})

export default async function LedgerAccountOverview({
    showFees,
    ledgerAccount,
    balance,
    depositPaymentMethods,
    capabilities,
}: Props) {
    const stripeAvailable = depositPaymentMethods === undefined || depositPaymentMethods.includes('STRIPE')
    const customerSessionClientSecret = capabilities.canDeposit.authorized && stripeAvailable
        ? await getCustomerSessionClientSecret()
        : undefined
    const depositorId = await withPageSession(({ user }) => user?.id)

    return <LedgerAccountCard title="Kontooversikt">
        <LedgerAccountBalance balance={balance} showFees={showFees} />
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
                capabilities.canDeposit.authorized && depositorId !== undefined &&
                <DepositModal
                    ledgerAccountId={ledgerAccount.id}
                    paidById={depositorId}
                    customerSessionClientSecret={customerSessionClientSecret}
                    availablePaymentMethods={depositPaymentMethods}
                />
            }
            { capabilities.canPayout.authorized && <PayoutModal ledgerAccountId={ledgerAccount.id} /> }
            {
                capabilities.canFreeze.authorized &&
                <LedgerAccountFreezeButton ledgerAccount={ledgerAccount} className="ml-auto" />
            }
        </div>
    </LedgerAccountCard>
}
