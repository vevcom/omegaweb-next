'use client'
import { Form } from '@/components/Form/Declared/Form'
import { applicationCapabilities } from '@/capabilities/applications/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateApplicationPeriodSubmitter,
    Field: CreateApplicationPeriodField,
    Allowed: CreateApplicationPeriodAllowed,
} = Form.Submitter({
    capability: applicationPeriodCapabilities.create,
    navigateOnSuccess: periodBySavedName,
})

export const {
    Submitter: UpdateApplicationPeriodSubmitter,
    Field: UpdateApplicationPeriodField,
    Allowed: UpdateApplicationPeriodAllowed,
} = Form.Submitter({
    capability: applicationPeriodCapabilities.update,
    navigateOnSuccess: periodBySavedName,
})

export const {
    Submitter: RemoveAllApplicationTextsSubmitter,
    Allowed: RemoveAllApplicationTextsAllowed,
} = Form.Submitter({
    capability: applicationPeriodCapabilities.removeAllApplicationTexts,
})

export const {
    Submitter: DestroyApplicationPeriodSubmitter,
    Allowed: DestroyApplicationPeriodAllowed,
} = Form.Submitter({
    capability: applicationPeriodCapabilities.destroy,
    navigateOnSuccess: (saved, applicationsHref: AppHref) => applicationsHref,
})

export const { Submitter: CreateApplicationSubmitter, Field: CreateApplicationField } = Form.Submitter({
    capability: applicationCapabilities.create,
})

export const { Submitter: UpdateApplicationSubmitter, Field: UpdateApplicationField } = Form.Submitter({
    capability: applicationCapabilities.update,
})

export const { Submitter: DestroyApplicationSubmitter } = Form.Submitter({
    capability: applicationCapabilities.destroy,
})

export const { Submitter: PrioritizeApplicationsSubmitter, Field: PrioritizeApplicationsField } = Form.Submitter({
    capability: applicationCapabilities.prioritize,
    revertToDefaultsOnError: true,
})

/** The page of a period is named by the period, so a save goes to it by the name saved. */
function periodBySavedName(saved: Record<string, unknown>, applicationsHref: AppHref) {
    return typeof saved.name === 'string' ? appHref(`${applicationsHref}/${encodeURIComponent(saved.name)}`) : null
}
