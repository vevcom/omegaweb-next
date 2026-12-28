import DeleteUserForm from './DeleteUserForm'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import Date from '@/components/Date/Date'
import { accountDeletionDays } from '@/services/users/constants'
import { displayAmount } from '@/lib/currency/convert'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('users/deletion-requests', session)
        return userServerCapabilities.readDeletionRequests({})
    },
    metadata: () => ({ title: 'Ønsker om sletting' }),
    render: ({ data: users }) => (
        <div className="p-[1em] overflow-x-auto">
            <h1>Ønsker om sletting</h1>
            <p>
                Disse har bedt om at kontoen deres blir slettet. Det skal være gjort innen {accountDeletionDays} dager.
                De får en e-post når det er gjort.
            </p>
            {users.length === 0 ? <p>Ingen venter på å få kontoen sin slettet.</p> : (
                <table className="ohma-table">
                    <thead>
                        <tr>
                            <th>Bedt om</th>
                            <th>Navn</th>
                            <th>Brukernavn</th>
                            <th>På kontoen</th>
                            <th>Sletting</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(({ deletionRequestedAt, balance, ...user }) => (
                            <tr key={user.id}>
                                <td>{deletionRequestedAt && <Date date={deletionRequestedAt} includeTime={false} />}</td>
                                <td>{user.firstname} {user.lastname}</td>
                                <td>{user.username}</td>
                                <td>{displayAmount(balance, false)}</td>
                                <td><DeleteUserForm user={user} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    ),
})

export default page
export { generateMetadata }
