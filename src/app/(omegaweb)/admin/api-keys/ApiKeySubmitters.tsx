'use client'
import { apiKeyKinds } from './ApiKeyKinds'
import ShownApiKey from './ShownApiKey'
import { Submitter } from '@/components/Submitter/Submitter'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'

const createApiKeyConfig = { capability: apiKeyCapabilities.create }

export type CreateApiKeyBody = Submitter.BodyOf<typeof createApiKeyConfig>

export const CreateApiKeySubmitter = Submitter.fromCapability(createApiKeyConfig, members => <>
    <members.Field kind="string" name="name" label="Navn" />
    <ShownApiKey members={members} />
</>)

export const UpdateApiKeySubmitter = Submitter.fromCapability({
    capability: apiKeyCapabilities.update,
    kinds: apiKeyKinds,
    // An update goes to the page of the key by the name saved.
    navigateOnSuccess: ({ name }) => (typeof name === 'string' ? adminRoutes.apiKeys.apiKey({ name }).href : null),
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="boolean" slider name="active" label="Aktiv" />
    <Field kind="clearableDate" includeTime name="expiresAt" label="Utløpsdato" />
    <Field kind="permissions" name="permissions" label="Tillatelser" />
</>)

export const DestroyApiKeySubmitter = Submitter.fromCapability({
    capability: apiKeyCapabilities.destroy,
    navigateOnSuccess: () => adminRoutes.apiKeys.href,
})
