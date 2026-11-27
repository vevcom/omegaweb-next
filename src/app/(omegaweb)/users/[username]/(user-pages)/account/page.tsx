import LedgerAccountOverview from '@/components/Ledger/Accounts/LedgerAccountOverviewCard'
import { LedgerAccountPaymentMethods } from '@/components/Ledger/Accounts/LedgerAccountPaymentMethodsCard'
import {
    LedgerAccountTransactionSummary,
    transactionSummarySize,
} from '@/components/Ledger/Accounts/LedgerAccountTransactionSummaryCard'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { stripeCustomerOperations } from '@/services/stripeCustomers/operations'
import { userOperations } from '@/services/users/operations'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { serverPage, withFallback } from '@/app/ServerPage'
import { Suspendful } from '@/app/Suspendful'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'account', session)

        const ledgerAccount = await ledgerAccountOperations.read({ params: { userId: profile.user.id } })
        const balance = await ledgerAccountOperations.calculateBalance({ params: { ledgerAccountId: ledgerAccount.id } })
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
                    const user = await userOperations.read({ params: { id: data.userId } }) // TODO: Change to better method
                    const savedPaymentMethods = await withFallback(
                        stripeCustomerOperations.readSavedPaymentMethods({ params: { userId: data.userId } }),
                        []
                    )
                    return { studentCard: user.studentCard, savedPaymentMethods }
                }}
                section={LedgerAccountPaymentMethods}
                props={{ userId: data.userId }}
            />
            <Suspendful
                operation={async () => ({
                    transactions: await ledgerTransactionOperations.readPage({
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
                    transactionsHref: appHref(`/users/${data.username}/account/transactions`),
                }}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
