import LedgerAccountGroupsCard from '@/components/Ledger/Accounts/LedgerAccountGroupsCard'
import EditLedgerAccountDetailsForm from '@/components/Ledger/Accounts/EditLedgerAccountDetailsForm'
import PopUp from '@/components/PopUp/PopUp'
import LedgerAccountOverview from '@/components/Ledger/Accounts/LedgerAccountOverviewCard'
import LedgerAccountTransactionSummary from '@/components/Ledger/Accounts/LedgerAccountTransactionSummaryCard'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ accountId: string }>) => {
        const accountId = Number(params.accountId)

        if (!accountId) {
            notFound()
        }

        return ledgerAccountOperations.read({ params: { ledgerAccountId: accountId } })
    },
    capabilities: (ledgerAccount, session) => ({
        canUpdate: {
            capability: ledgerAccountCapabilities.update,
            authorizerData: { accounts: [ledgerAccount.ownership] },
        },
        canChangeGroups: {
            capability: ledgerAccountCapabilities.updateAsAdmin,
            authorizerData: { accounts: [ledgerAccount.ownership] },
        },
        // Only MANUAL deposits are offered here, and those take the manual payment's rule on top.
        canDeposit: {
            capability: ledgerMovementCapabilities.createDeposit,
            authorizerData: { accounts: [ledgerAccount.ownership], callerId: session.user?.id },
        },
        canPayout: {
            capability: ledgerMovementCapabilities.createPayout,
            authorizerData: { accounts: [ledgerAccount.ownership] },
        },
        canPayManually: { capability: paymentCapabilities.createManual },
        // Unfreezing takes more than freezing, so the rule follows the state the button changes.
        canFreeze: ledgerAccount.frozen
            ? {
                capability: ledgerAccountCapabilities.updateAsAdmin,
                authorizerData: { accounts: [ledgerAccount.ownership] },
            }
            : { capability: ledgerAccountCapabilities.update, authorizerData: { accounts: [ledgerAccount.ownership] } },
    }),
    render: ({ data: ledgerAccount, capabilities }) => (
        <div className="flex flex-col gap-2">
            {ledgerAccount.type === 'GROUP' && capabilities.canUpdate.authorized && (
                <PopUp
                    popUpKey="editLedgerAccountDetails"
                    showButtonClass="
                        self-end size-[20px] bg-base-100 border-none rounded-full cursor-pointer transition-[background]
                        duration-500 flex justify-center items-center text-base-content
                        hover:bg-base-200
                    "
                    showButtonContent={<FontAwesomeIcon icon={faPencil} className="text-base-content" />}
                >
                    <EditLedgerAccountDetailsForm
                        ledgerAccount={ledgerAccount}
                        popUpKey="editLedgerAccountDetails"
                    />
                </PopUp>
            )}
            {ledgerAccount.type === 'GROUP' && (
                <LedgerAccountGroupsCard
                    ledgerAccountId={ledgerAccount.id}
                    ownership={ledgerAccount.ownership}
                    groupIds={ledgerAccount.groupIds}
                    capabilities={{ canChangeGroups: capabilities.canChangeGroups }}
                />
            )}
            <LedgerAccountOverview
                ledgerAccount={ledgerAccount}
                depositPaymentMethods={['MANUAL']}
                capabilities={capabilities}
                showFees
            />
            {/* Add link to products overview */}
            <LedgerAccountTransactionSummary
                accountId={ledgerAccount.id}
                transactionsHref={appHref(`/admin/accounts/${ledgerAccount.id}/transactions`)}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
