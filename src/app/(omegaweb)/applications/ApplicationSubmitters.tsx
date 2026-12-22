'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { applicationCapabilities } from '@/capabilities/applications/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'
import type { ExpandedApplicationPeriod } from '@/services/applications/periods/types'
import type { ExpandedCommittee } from '@/services/groups/committees/types'

type ApplicationPeriodProps = {
    committees: Pick<ExpandedCommittee, 'id' | 'name'>[],
    period?: Pick<ExpandedApplicationPeriod, 'name'>,
}

const updateApplicationPeriodConfig = {
    capability: applicationPeriodCapabilities.update,
    navigateOnSuccess: periodBySavedName,
}

// Creating takes every field that updating may leave out, so the fields both forms show are typed by the update's.
type ApplicationPeriodBody = Submitter.BodyOf<typeof updateApplicationPeriodConfig, ApplicationPeriodProps>
type ApplicationPeriodFieldsProps = {
    members: Pick<ApplicationPeriodBody['members'], 'Field'>,
    props: ApplicationPeriodProps,
}

export const CreateApplicationPeriodSubmitter = Submitter.fromCapability({
    capability: applicationPeriodCapabilities.create,
    navigateOnSuccess: periodBySavedName,
}, members => (props: ApplicationPeriodProps) => <ApplicationPeriodFields members={members} props={props} />)

export const UpdateApplicationPeriodSubmitter = Submitter.fromCapability(
    updateApplicationPeriodConfig,
    members => (props: ApplicationPeriodProps) => <ApplicationPeriodFields members={members} props={props} />,
)

export const RemoveAllApplicationTextsSubmitter = Submitter.fromCapability({
    capability: applicationPeriodCapabilities.removeAllApplicationTexts,
})

export const DestroyApplicationPeriodSubmitter = Submitter.fromCapability({
    capability: applicationPeriodCapabilities.destroy,
    navigateOnSuccess: (saved, applicationsHref: AppHref) => applicationsHref,
})

export const CreateApplicationSubmitter = Submitter.fromCapability({
    capability: applicationCapabilities.create,
}, ({ Field }) => <Field kind="text" name="text" label="Søknadstekst" className="min-w-[50vw] h-[20vh]" />)

export const UpdateApplicationSubmitter = Submitter.fromCapability({
    capability: applicationCapabilities.update,
}, ({ Field }) => <Field kind="text" name="text" label="Søknadstekst" className="min-w-[50vw] h-[20vh]" />)

export const DestroyApplicationSubmitter = Submitter.fromCapability({
    capability: applicationCapabilities.destroy,
})

/** The fields of a period, which creating and updating take by the same names. */
function ApplicationPeriodFields({ members: { Field }, props: { committees, period } }: ApplicationPeriodFieldsProps) {
    return <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="date" name="startDate" label="Starttid" includeTime />
        <Field kind="date" name="endDate" label="Sluttid" includeTime />
        <Field kind="date" name="endPriorityDate" label="Frist for prioritering" includeTime />
        <h3>Komitéer som deltar i søknadsperioden</h3>
        {period && <Form.Text className="text-error">
            <p>Fjerner du en komité, slettes alle søknadene til komitéen!</p>
        </Form.Text>}
        <Field
            kind="choices"
            name="participatingCommitteeIds"
            label="Deltakende komitéer"
            options={committees.map(committee => ({ value: committee.id, label: committee.name }))}
        />
    </>
}

/** The page of a period is named by the period, so a save goes to it by the name saved. */
function periodBySavedName(saved: Record<string, unknown>, applicationsHref: AppHref) {
    return typeof saved.name === 'string' ? appHref(`${applicationsHref}/${encodeURIComponent(saved.name)}`) : null
}
