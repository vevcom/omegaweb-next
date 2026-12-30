import TransactionList from '@/components/Ledger/Transactions/LedgerTransactionList'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage, withFallback } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.accounts.account.transactions,
    operation: async ({ params: { accountId } }) => {
        // An account the user may not read, or that is not there, is owned by no one the list
        // could be for, as the read of a page counts it.
        const account = await withFallback(
            ledgerAccountServerCapabilities.read({ params: { ledgerAccountId: accountId } }),
            null,
        )
        return { accountId, ownership: account?.ownership ?? { userId: null, groupIds: [] } }
    },
    metadata: () => ({ title: 'Transaksjoner' }),
    render: ({ data }) => <div className="rounded-round p-(--card-padding)">
        <TransactionList accountId={data.accountId} ownership={data.ownership} />
    </div>,
})

export default page
export { generateMetadata }
