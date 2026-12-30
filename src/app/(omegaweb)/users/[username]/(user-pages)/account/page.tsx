import LedgerAccountOverview from '@/components/Ledger/Accounts/LedgerAccountOverviewCard'
import { LedgerAccountPaymentMethods } from '@/components/Ledger/Accounts/LedgerAccountPaymentMethodsCard'
import {
    LedgerAccountTransactionSummary,
    transactionSummarySize,
} from '@/components/Ledger/Accounts/LedgerAccountTransactionSummaryCard'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { ledgerTransactionServerCapabilities } from '@/capabilities/ledger/transactions/serverCapabilities'
import { stripeCustomerServerCapabilities } from '@/capabilities/stripeCustomers/serverCapabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { serverPage, withFallback } from '@/app/ServerPage'
import { Suspendful } from '@/app/Suspendful'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'account', session)

        const ledgerAccount = await ledgerAccountServerCapabilities.read({ params: { userId: profile.user.id } })
        const balance = await ledgerAccountServerCapabilities.calculateBalance({
            params: { ledgerAccountId: ledgerAccount.id },
        })
        return { ledgerAccount, balance, userId: profile.user.id, username: profile.user.username }
    },
    capabilities: (data, session) => ({
        deposit: {
            capability: ledgerMovementCapabilities.createDeposit,
            authorizerData: { accounts: [data.ledgerAccount.ownership], callerId: session.user?.id },
        },
        payout: {
            capability: ledgerMovementCapabilities.createPayout,
            authorizerData: { accounts: [data.ledgerAccount.ownership] },
        },
        payManually: { capability: paymentCapabilities.createManual },
        seeFees: { capability: ledgerAccountCapabilities.readPage },
        // Unfreezing takes more than freezing, so the authorizer follows the state the button changes.
        freeze: data.ledgerAccount.frozen
            ? {
                capability: ledgerAccountCapabilities.updateAsAdmin,
                authorizerData: { accounts: [data.ledgerAccount.ownership] },
            }
            : { capability: ledgerAccountCapabilities.update, authorizerData: { accounts: [data.ledgerAccount.ownership] } },
    }),
    render: ({ data, allowed }) => (
        <div className="flex flex-col gap-2">
            <LedgerAccountOverview
                ledgerAccount={data.ledgerAccount}
                balance={data.balance}
                allowed={allowed}
                showFees={allowed.seeFees.authorized}
            />
            <Suspendful
                operation={async () => {
                    // TODO: Change to better method
                    const user = await userServerCapabilities.read({ params: { id: data.userId } })
                    const savedPaymentMethods = await withFallback(
                        stripeCustomerServerCapabilities.readSavedPaymentMethods({ params: { userId: data.userId } }),
                        []
                    )
                    return { studentCard: user.studentCard, savedPaymentMethods }
                }}
                section={LedgerAccountPaymentMethods}
                props={{ userId: data.userId }}
            />
            <Suspendful
                operation={async () => ({
                    transactions: await ledgerTransactionServerCapabilities.readPage({
                        params: {
                            paging: {
                                page: { page: 0, pageSize: transactionSummarySize, cursor: null },
                                details: { accountId: data.ledgerAccount.id },
                            },
                        },
                    }),
                })}
                section={LedgerAccountTransactionSummary}
                props={{
                    accountId: data.ledgerAccount.id,
                    transactionsHref: omegaLinks.userPage(data, 'account/transactions'),
                }}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
