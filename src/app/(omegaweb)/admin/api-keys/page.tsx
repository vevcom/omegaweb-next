import CreateApiKeyForm from './CreateApiKeyForm'
import { CreateApiKeySubmitter } from './ApiKeySubmitters'
import { Form } from '@/components/Form/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { apiKeyServerCapabilities } from '@/capabilities/apiKeys/serverCapabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'
import DateDisplay from '@/components/DateDisplay/DateDisplay'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import RowLink from '@/components/Table/RowLink'

const popUpKey = 'createApiKey'
const activeKeyClass = 'bg-[color-mix(in_srgb,var(--color-success),white_50%)] text-success'
const inactiveKeyClass = 'bg-[color-mix(in_srgb,var(--color-error),white_50%)] text-error'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.apiKeys,
    operation: async ({ session }) => {
        await authorizeAdminPage('api-keys', session)
        return apiKeyServerCapabilities.readMany({})
    },
    metadata: () => ({ title: 'API-nøkler' }),
    render: ({ data: apiKeys }) => (
        <PageWrapper headerItem={
            <Form.Allowed submitter={CreateApiKeySubmitter}>
                <AddHeaderItemPopUp popUpKey={popUpKey}>
                    <CreateApiKeyForm popUpKey={popUpKey} />
                </AddHeaderItemPopUp>
            </Form.Allowed>
        }>
            <div className="max-mobile:max-w-[80vw] max-mobile:overflow-y-scroll">
                <table className="ohma-table">
                    <thead>
                        <tr>
                            <th>Navn</th>
                            <th>Opprettet</th>
                            <th>Sist oppdatert</th>
                            <th>Utløper</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {apiKeys.map(apiKey => (
                            <tr
                                key={apiKey.id}
                                className={`
                                    relative
                                    ${apiKey.active ? activeKeyClass : inactiveKeyClass}
                                `}
                            >
                                <td>
                                    <RowLink href={adminRoutes.apiKeys.apiKey(apiKey)}>
                                        {apiKey.name}
                                    </RowLink>
                                </td>
                                <td><DateDisplay date={apiKey.createdAt} /></td>
                                <td><DateDisplay date={apiKey.updatedAt} /></td>
                                <td>{apiKey.expiresAt ? <DateDisplay date={apiKey.expiresAt} /> : 'Ikke satt'}</td>
                                <td>{apiKey.active ? 'AKTIV' : 'INAKTIV'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
