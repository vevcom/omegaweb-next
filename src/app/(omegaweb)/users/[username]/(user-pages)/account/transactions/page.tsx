import Card from '@/components/UI/Card'
import TransactionList from '@/components/Ledger/Transactions/LedgerTransactionList'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.account.transactions,
    operation: async ({ params, session }) => {
        const { profile } = await getProfileForUserPage(params, 'account', session)

        return ledgerAccountServerCapabilities.read({ params: { userId: profile.user.id } })
    },
    render: ({ data: ledgerAccount }) => (
        <Card className="overflow-x-auto">
            <TransactionList accountId={ledgerAccount.id} ownership={ledgerAccount.ownership} />
        </Card>
    ),
})

export default page
export { generateMetadata }
