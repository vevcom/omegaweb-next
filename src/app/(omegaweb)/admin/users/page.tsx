import LinkFeideAccountForm from './LinkFeideAccountForm'
import CreateUserForm from '@/components/User/CreateUserForm'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.users,
    operation: ({ session }) => authorizeAdminPage('users', session),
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
