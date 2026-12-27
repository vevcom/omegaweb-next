import { LedgerAccountGroupsCard } from '@/components/Ledger/Accounts/LedgerAccountGroupsCard'
import EditLedgerAccountDetailsForm from '@/components/Ledger/Accounts/EditLedgerAccountDetailsForm'
import PopUp from '@/components/PopUp/PopUp'
import LedgerAccountOverview from '@/components/Ledger/Accounts/LedgerAccountOverviewCard'
import {
    LedgerAccountTransactionSummary,
    transactionSummarySize,
} from '@/components/Ledger/Accounts/LedgerAccountTransactionSummaryCard'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { flattenExpandedGroups } from '@/services/groups/flattenExpandedGroups'
import { ledgerAccountName } from '@/services/ledger/accounts/ledgerAccountName'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { ledgerTransactionServerCapabilities } from '@/capabilities/ledger/transactions/serverCapabilities'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import { userCapabilities } from '@/capabilities/users/capabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { runCapability } from '@/auth/authorizer/capabilities'
import { serverPage } from '@/app/ServerPage'
import { Suspendful } from '@/app/Suspendful'
import { appHref } from '@/lib/sites/href'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPencil } from '@fortawesome/free-solid-svg-icons'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ accountId: string }>) => {
        const accountId = Number(params.accountId)

        if (!accountId) {
            notFound()
        }

        const { member, ...ledgerAccount } = await ledgerAccountServerCapabilities.read({
            params: { ledgerAccountId: accountId },
        })
        const balance = await ledgerAccountServerCapabilities.calculateBalance({ params: { ledgerAccountId: accountId } })

        // LEDGER_ADMIN opens the account, but who the member is takes what their profile takes.
        const opensProfile = member && !member.archived && runCapability(session, {
            capability: userCapabilities.readProfile,
            authorizerData: { userField: { username: member.username } },
        }).authorized
        return { ledgerAccount, balance, member: opensProfile ? member : null }
    },
    metadata: ({ ledgerAccount, member }) => {
        if (ledgerAccount.type === 'GROUP') return { title: ledgerAccountName(ledgerAccount, 'Gruppekonto') }
        return { title: member ? `Kontoen til ${member.firstname} ${member.lastname}` : 'Medlemskonto' }
    },
    capabilities: ({ ledgerAccount }, session) => ({
        update: {
            capability: ledgerAccountCapabilities.update,
            authorizerData: { accounts: [ledgerAccount.ownership] },
        },
        changeGroups: {
            capability: ledgerAccountCapabilities.updateAsAdmin,
            authorizerData: { accounts: [ledgerAccount.ownership] },
        },
        // Only MANUAL deposits are offered here, and those take the manual payment's authorizer on top.
        deposit: {
            capability: ledgerMovementCapabilities.createDeposit,
            authorizerData: { accounts: [ledgerAccount.ownership], callerId: session.user?.id },
        },
        payout: {
            capability: ledgerMovementCapabilities.createPayout,
            authorizerData: { accounts: [ledgerAccount.ownership] },
        },
        payManually: { capability: paymentCapabilities.createManual },
        // Unfreezing takes more than freezing, so the authorizer follows the state the button changes.
        freeze: ledgerAccount.frozen
            ? {
                capability: ledgerAccountCapabilities.updateAsAdmin,
                authorizerData: { accounts: [ledgerAccount.ownership] },
            }
            : { capability: ledgerAccountCapabilities.update, authorizerData: { accounts: [ledgerAccount.ownership] } },
    }),
    render: ({ data: { ledgerAccount, balance, member }, allowed }) => (
        <div className="flex flex-col gap-2">
            {member && (
                <p className="px-(--card-padding) pt-(--card-padding)">
                    Kontoen tilhører{' '}
                    <SiteLink href={omegaLinks.user(member)}>{member.firstname} {member.lastname}</SiteLink>
                </p>
            )}
            {ledgerAccount.type === 'GROUP' && allowed.update.authorized && (
                <PopUp
                    popUpKey="editLedgerAccountDetails"
                    showButtonClass="
                        relative self-end size-[20px] bg-base-100 border-none rounded-full cursor-pointer
                        transition-[background] duration-500 flex justify-center items-center text-base-content
                        hover:bg-base-200
                    "
                    showButtonContent={<>
                        <FontAwesomeIcon icon={faPencil} className="text-base-content" />
                        <span className="sr-only">Rediger kontoen</span>
                    </>}
                >
                    <EditLedgerAccountDetailsForm
                        ledgerAccount={ledgerAccount}
                        popUpKey="editLedgerAccountDetails"
                    />
                </PopUp>
            )}
            {ledgerAccount.type === 'GROUP' && (
                <Suspendful
                    operation={async () => ({
                        allGroups: flattenExpandedGroups(await groupServerCapabilities.readExpandedOfAllTypes({})),
                    })}
                    section={LedgerAccountGroupsCard}
                    props={{
                        ledgerAccountId: ledgerAccount.id,
                        ownership: ledgerAccount.ownership,
                        groupIds: ledgerAccount.groupIds,
                        allowed: { changeGroups: allowed.changeGroups },
                    }}
                />
            )}
            <LedgerAccountOverview
                ledgerAccount={ledgerAccount}
                balance={balance}
                depositPaymentMethods={['MANUAL']}
                allowed={allowed}
                showFees
            />
            {/* Add link to products overview */}
            <Suspendful
                operation={async () => ({
                    transactions: await ledgerTransactionServerCapabilities.readPage({
                        params: {
                            paging: {
                                page: { page: 0, pageSize: transactionSummarySize, cursor: null },
                                details: { accountId: ledgerAccount.id },
                            },
                        },
                    }),
                })}
                section={LedgerAccountTransactionSummary}
                props={{
                    accountId: ledgerAccount.id,
                    transactionsHref: appHref(`/admin/accounts/${ledgerAccount.id}/transactions`),
                }}
            />
        </div>
    ),
})

export default page
export { generateMetadata }
