import { DestroyApiKeySubmitter, UpdateApiKeySubmitter } from '@/app/(omegaweb)/admin/api-keys/ApiKeySubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { apiKeyServerCapabilities } from '@/capabilities/apiKeys/serverCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Date from '@/app/_components/Date/Date'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ name: string }>) =>
        apiKeyServerCapabilities.read({ params: { name: decodeURIComponent(params.name) } }),
    metadata: () => ({ title: 'API-nøkkel' }),
    render: ({ data: apiKey }) => (
        <PageWrapper>
            <div>
                <h2>Navn: {apiKey.name}</h2>
                <i>{apiKey.active ? 'Denne API-nøkkelen er aktiv' : 'Denne API-nøkkelen er inaktiv'}</i>
                <div className="mt-[2em]">
                    <p>Utløper: {apiKey.expiresAt ? <Date date={apiKey.expiresAt} /> : 'aldri'}</p>
                    <p>Opprettet: <Date date={apiKey.createdAt} /></p>
                    <p>Sist oppdatert: <Date date={apiKey.updatedAt} /></p>
                </div>

                <div className="mt-[1em] pt-[1em] border-t-[.3em] border-base-300">
                    <h2>Endre nøkkelen</h2>
                    <Form.Form
                        submitter={Submitter.bind(UpdateApiKeySubmitter, { params: { id: apiKey.id } })}
                        defaultValues={{
                            name: apiKey.name,
                            active: apiKey.active,
                            expiresAt: apiKey.expiresAt ?? undefined,
                            permissions: apiKey.permissions,
                        }}
                        submitText="Oppdater"
                        refreshOnSuccess
                    />
                    <Form.Form
                        submitter={Submitter.bind(DestroyApiKeySubmitter, { params: { id: apiKey.id } })}
                        submitText="Slett nøkkel"
                        confirmation={{
                            text: 'Er du sikker på at du vil slette denne nøkkelen? ' +
                                'Vi anbefaler heller å deaktivere den.',
                            confirm: true,
                        }}
                        submitColor="error"
                    />
                </div>
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
