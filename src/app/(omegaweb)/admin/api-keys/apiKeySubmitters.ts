'use client'
import { apiKeyKinds } from './ApiKeyKinds'
import { apiKeyHref } from './apiKeyHref'
import { Form } from '@/components/Form/Declared/Form'
import { apiKeyCapabilities } from '@/capabilities/apiKeys/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateApiKeySubmitter,
    Field: CreateApiKeyField,
    Result: CreateApiKeyResult,
    Allowed: CreateApiKeyAllowed,
} = Form.Submitter({
    capability: apiKeyCapabilities.create,
})

export const { Submitter: UpdateApiKeySubmitter, Field: UpdateApiKeyField } = Form.Submitter({
    capability: apiKeyCapabilities.update,
    kinds: apiKeyKinds,
    // An update goes to the page of the key by the name saved.
    navigateOnSuccess: (saved, apiKeysHref: AppHref) => (
        typeof saved.name === 'string' ? apiKeyHref(apiKeysHref, saved.name) : null
    ),
})

export const { Submitter: DestroyApiKeySubmitter } = Form.Submitter({
    capability: apiKeyCapabilities.destroy,
    navigateOnSuccess: (saved, apiKeysHref: AppHref) => apiKeysHref,
})
