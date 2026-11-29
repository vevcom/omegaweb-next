'use client'
import { Form } from '@/components/Form/Declared/Form'
import { applicationCapabilities } from '@/capabilities/applications/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const [CreateApplicationPeriodSubmitter, CreateApplicationPeriodField] = Form.Submitter({
    capability: applicationPeriodCapabilities.create,
    navigateOnSuccess: periodBySavedName,
})

export const [UpdateApplicationPeriodSubmitter, UpdateApplicationPeriodField] = Form.Submitter({
    capability: applicationPeriodCapabilities.update,
    navigateOnSuccess: periodBySavedName,
})

export const [RemoveAllApplicationTextsSubmitter] = Form.Submitter({
    capability: applicationPeriodCapabilities.removeAllApplicationTexts,
})

export const [DestroyApplicationPeriodSubmitter] = Form.Submitter({
    capability: applicationPeriodCapabilities.destroy,
    navigateOnSuccess: (saved, applicationsHref: AppHref) => applicationsHref,
})

export const [CreateApplicationSubmitter, CreateApplicationField] = Form.Submitter({
    capability: applicationCapabilities.create,
})

export const [UpdateApplicationSubmitter, UpdateApplicationField] = Form.Submitter({
    capability: applicationCapabilities.update,
})

export const [DestroyApplicationSubmitter] = Form.Submitter({
    capability: applicationCapabilities.destroy,
})

/** The page of a period is named by the period, so a save goes to it by the name saved. */
function periodBySavedName(saved: Record<string, unknown>, applicationsHref: AppHref) {
    return typeof saved.name === 'string' ? appHref(`${applicationsHref}/${encodeURIComponent(saved.name)}`) : null
}
