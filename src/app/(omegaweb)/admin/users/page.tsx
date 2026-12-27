import LinkFeideAccountForm from './LinkFeideAccountForm'
import CreateUserForm from '@/components/User/CreateUserForm'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => authorizeAdminPage('users', session),
    metadata: () => ({ title: 'Brukere' }),
    render: () => (
        <div className="
            w-full
            [&>*]:w-1/2
        ">
            <CreateUserForm />
            <LinkFeideAccountForm />
        </div>
    ),
})

export default page
export { generateMetadata }
