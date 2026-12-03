import LinkFeideAccountForm from './LinkFeideAccountForm'
import CreateUserForm from '@/components/User/CreateUserForm'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => authorizeAdminPage('users', session),
    capabilities: () => ({
        linkFeideAccount: { capability: authCapabilities.adminLinkFeideAccount },
    }),
    render: ({ allowed }) => (
        <div className="
            w-full
            [&>*]:w-1/2
        ">
            <CreateUserForm />
            {allowed.linkFeideAccount.authorized && <LinkFeideAccountForm />}
        </div>
    ),
})

export default page
export { generateMetadata }
