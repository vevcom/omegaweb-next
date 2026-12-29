import CreateApiKeyForm from './CreateApiKeyForm'
import { apiKeyHref } from './apiKeyHref'
import { CreateApiKeySubmitter } from './ApiKeySubmitters'
import { Form } from '@/components/Form/Form'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { apiKeyServerCapabilities } from '@/capabilities/apiKeys/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import Date from '@/components/Date/Date'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import RowLink from '@/components/Table/RowLink'
import EmptyRow from '@/components/Table/EmptyRow'
import Table from '@/components/Table/Table'
import type { PageOperationArgs } from '@/app/ServerPage'

const popUpKey = 'createApiKey'
const activeKeyClass = 'bg-[color-mix(in_srgb,var(--color-success),white_50%)] text-success'
const inactiveKeyClass = 'bg-[color-mix(in_srgb,var(--color-error),white_50%)] text-error'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('api-keys', session)
        return apiKeyServerCapabilities.readMany({})
    },
    metadata: () => ({ title: 'API-nøkler' }),
    render: ({ data: apiKeys }) => (
        <PageWrapper createItem={
            <Form.Allowed submitter={CreateApiKeySubmitter}>
                <AddHeaderItemPopUp popUpKey={popUpKey}>
                    <CreateApiKeyForm popUpKey={popUpKey} />
                </AddHeaderItemPopUp>
            </Form.Allowed>
        }>
            <Table>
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
                    {apiKeys.length === 0 && <EmptyRow columns={5}>Ingen API-nøkler ennå.</EmptyRow>}
                    {apiKeys.map(apiKey => (
                        <tr
                            key={apiKey.id}
                            className={`
                                relative
                                ${apiKey.active ? activeKeyClass : inactiveKeyClass}
                            `}
                        >
                            <td>
                                <RowLink href={apiKeyHref(apiKey.name)}>
                                    {apiKey.name}
                                </RowLink>
                            </td>
                            <td><Date date={apiKey.createdAt} /></td>
                            <td><Date date={apiKey.updatedAt} /></td>
                            <td>{apiKey.expiresAt ? <Date date={apiKey.expiresAt} /> : 'Ikke satt'}</td>
                            <td>{apiKey.active ? 'AKTIV' : 'INAKTIV'}</td>
                        </tr>
                    ))}
                </tbody>
            </Table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
