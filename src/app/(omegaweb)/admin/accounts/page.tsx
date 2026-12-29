import LedgerAccountList from '@/components/Ledger/Accounts/LedgerAccountList'
import { texts } from '@/components/Ledger/Accounts/texts'
import CreateGroupLedgerAccountForm from '@/components/Ledger/Accounts/CreateGroupLedgerAccountForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const popUpKey = 'createGroupLedgerAccount'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => authorizeAdminPage('accounts', session),
    capabilities: () => ({
        create: { capability: ledgerAccountCapabilities.create },
    }),
    metadata: () => ({ title: texts.groupAccounts }),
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
