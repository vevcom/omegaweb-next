import LedgerAccountList from '@/components/Ledger/Accounts/LedgerAccountList'
import CreateGroupLedgerAccountForm from '@/components/Ledger/Accounts/CreateGroupLedgerAccountForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const popUpKey = 'createGroupLedgerAccount'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.accounts,
    operation: ({ session }) => authorizeAdminPage('accounts', session),
    capabilities: () => ({
        create: { capability: ledgerAccountCapabilities.create },
    }),
    metadata: () => ({ title: 'Gruppekontoer' }),
    render: ({ allowed }) => (
        <PageWrapper headerItem={
            allowed.create.authorized &&
            <AddHeaderItemPopUp popUpKey={popUpKey}>
                <CreateGroupLedgerAccountForm popUpKey={popUpKey} />
            </AddHeaderItemPopUp>
        }>
            <LedgerAccountList />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
