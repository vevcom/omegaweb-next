'use client'
import { apiKeyKinds } from './ApiKeyKinds'
import { apiKeyHref } from './apiKeyHref'
import ShownApiKey from './ShownApiKey'
import { Submitter } from '@/components/Submitter/Submitter'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import type { AppHref } from '@/lib/sites/href'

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
    navigateOnSuccess: (saved, apiKeysHref: AppHref) => (
        typeof saved.name === 'string' ? apiKeyHref(apiKeysHref, saved.name) : null
    ),
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="boolean" slider name="active" label="Aktiv" />
    <Field kind="date" includeTime name="expiresAt" label="Utløpsdato" />
    <Field kind="permissions" name="permissions" label="Tillatelser" />
</>)

export const DestroyApiKeySubmitter = Submitter.fromCapability({
    capability: apiKeyCapabilities.destroy,
    navigateOnSuccess: (saved, apiKeysHref: AppHref) => apiKeysHref,
})
