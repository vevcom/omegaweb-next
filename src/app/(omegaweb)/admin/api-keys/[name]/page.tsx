import { DestroyApiKeySubmitter, UpdateApiKeySubmitter } from '@/app/(omegaweb)/admin/api-keys/ApiKeySubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { apiKeyServerCapabilities } from '@/capabilities/apiKeys/serverCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import DateDisplay from '@/components/DateDisplay/DateDisplay'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.apiKeys.apiKey,
    operation: async ({ params }) =>
        apiKeyServerCapabilities.read({ params: { name: params.name } }),
    metadata: () => ({ title: 'API-nøkkel' }),
    render: ({ data: apiKey }) => (
        <PageWrapper>
            <div>
                <h2>Navn: {apiKey.name}</h2>
                <i>{apiKey.active ? 'Denne API-nøkkelen er aktiv' : 'Denne API-nøkkelen er inaktiv'}</i>
                <div className="mt-[2em]">
                    <p>Utløper: {apiKey.expiresAt ? <DateDisplay date={apiKey.expiresAt} /> : 'aldri'}</p>
                    <p>Opprettet: <DateDisplay date={apiKey.createdAt} /></p>
                    <p>Sist oppdatert: <DateDisplay date={apiKey.updatedAt} /></p>
                </div>

                <div className="mt-[1em] pt-[1em] border-t-[.3em] border-base-300">
                    <h2>Endre nøkkelen</h2>
                    <Form.Form
                        submitter={Submitter.bind(UpdateApiKeySubmitter, { params: { id: apiKey.id } })}
                        defaultValues={{
                            name: apiKey.name,
                            active: apiKey.active,
                            expiresAt: apiKey.expiresAt,
                            permissions: apiKey.permissions,
                        }}
                        submitText="Oppdater"
                        refreshOnSuccess
                    />
                    <Form.Form
                        submitter={Submitter.bind(DestroyApiKeySubmitter, { params: { id: apiKey.id } })}
                        submitText="Slett nøkkel"
                        confirmation={
                            'Er du sikker på at du vil slette denne nøkkelen? '
                            + 'Vi anbefaler heller å deaktivere den.'
                        }
                        submitColor="error"
                    />
                </div>
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
