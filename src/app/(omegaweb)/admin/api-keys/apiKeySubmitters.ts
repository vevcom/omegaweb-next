'use client'
import { apiKeyKinds } from './ApiKeyKinds'
import { Form } from '@/components/Form/Declared/Form'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateApiKeySubmitter,
    Field: CreateApiKeyField,
    useResult: useCreateApiKeyResult,
} = Form.Submitter({
    capability: apiKeyCapabilities.create,
})

export const { Submitter: UpdateApiKeySubmitter, Field: UpdateApiKeyField } = Form.Submitter({
    capability: apiKeyCapabilities.update,
    kinds: apiKeyKinds,
    // The page of a key is named by the key, so an update goes to it by the name saved.
    navigateOnSuccess: (saved, apiKeysHref: AppHref) => (
        typeof saved.name === 'string' ? appHref(`${apiKeysHref}/${saved.name}`) : null
    ),
})

export const { Submitter: DestroyApiKeySubmitter } = Form.Submitter({
    capability: apiKeyCapabilities.destroy,
    navigateOnSuccess: (saved, apiKeysHref: AppHref) => apiKeysHref,
})
