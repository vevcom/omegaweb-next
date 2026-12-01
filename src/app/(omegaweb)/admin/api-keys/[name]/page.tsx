import {
    DestroyApiKeySubmitter,
    UpdateApiKeyField,
    UpdateApiKeySubmitter,
} from '@/app/(omegaweb)/admin/api-keys/apiKeySubmitters'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Date from '@/app/_components/Date/Date'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ name: string }>) =>
        apiKeyOperations.read({ params: { name: decodeURIComponent(params.name) } }),
    capabilities: () => ({
        canUpdateApiKey: { capability: apiKeyCapabilities.update },
        canDestroyApiKey: { capability: apiKeyCapabilities.destroy },
    }),
    metadata: () => ({ title: 'API-nøkkel' }),
    render: ({ data: apiKey, capabilities }) => (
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
                    {capabilities.canUpdateApiKey.authorized &&
                    <UpdateApiKeySubmitter
                        params={{ id: apiKey.id }}
                        defaultValues={{
                            name: apiKey.name,
                            active: apiKey.active,
                            expiresAt: apiKey.expiresAt ?? undefined,
                            permissions: apiKey.permissions,
                        }}
                        submitText="Oppdater"
                        refreshOnSuccess
                        navigateWith={appHref('/admin/api-keys')}
                    >
                        <UpdateApiKeyField kind="string" name="name" label="Navn" />
                        <UpdateApiKeyField kind="boolean" slider name="active" label="Aktiv" />
                        <UpdateApiKeyField kind="date" includeTime name="expiresAt" label="Utløpsdato" />
                        <UpdateApiKeyField kind="permissions" name="permissions" label="Tillatelser" />
                    </UpdateApiKeySubmitter>
                    }
                    {capabilities.canDestroyApiKey.authorized &&
                    <DestroyApiKeySubmitter
                        params={{ id: apiKey.id }}
                        submitText="Slett nøkkel"
                        confirmation={{
                            text: 'Er du sikker på at du vil slette denne nøkkelen? ' +
                                'Vi anbefaler heller å deaktivere den.',
                            confirm: true,
                        }}
                        submitColor="error"
                        navigateWith={appHref('/admin/api-keys')}
                    />
                    }
                </div>
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
