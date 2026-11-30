import LedgerAccountOverview from '@/components/Ledger/Accounts/LedgerAccountOverviewCard'
import LedgerAccountPaymentMethods from '@/components/Ledger/Accounts/LedgerAccountPaymentMethodsCard'
import LedgerAccountTransactionSummary from '@/components/Ledger/Accounts/LedgerAccountTransactionSummaryCard'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'account', session)

        const ledgerAccount = await ledgerAccountOperations.read({ params: { userId: profile.user.id } })
        return { ledgerAccount, userId: profile.user.id, username: profile.user.username }
    },
    capabilities: (data, session) => ({
        canDeposit: {
            capability: ledgerMovementCapabilities.createDeposit,
            authorizerData: { accounts: [data.ledgerAccount.ownership], callerId: session.user?.id },
        },
        canPayout: {
            capability: ledgerMovementCapabilities.createPayout,
            authorizerData: { accounts: [data.ledgerAccount.ownership] },
        },
        canPayManually: { capability: paymentCapabilities.createManual },
        canSeeFees: Require.permission('LEDGER_ADMIN'),
        // Unfreezing takes more than freezing, so the rule follows the state the button changes.
        canFreeze: data.ledgerAccount.frozen
            ? {
                capability: ledgerAccountCapabilities.updateAsAdmin,
                authorizerData: { accounts: [data.ledgerAccount.ownership] },
            }
            : { capability: ledgerAccountCapabilities.update, authorizerData: { accounts: [data.ledgerAccount.ownership] } },
    }),
    render: ({ data, capabilities }) => (
        <div className="flex flex-col gap-2">
            <LedgerAccountOverview
                ledgerAccount={data.ledgerAccount}
                capabilities={capabilities}
                showFees={capabilities.canSeeFees.authorized}
            />
            <LedgerAccountPaymentMethods userId={data.userId} />
            <LedgerAccountTransactionSummary
                accountId={data.ledgerAccount.id}
                transactionsHref={appHref(`/users/${data.username}/account/transactions`)}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
