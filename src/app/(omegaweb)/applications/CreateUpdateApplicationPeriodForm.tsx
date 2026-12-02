import {
    CreateApplicationPeriodField,
    CreateApplicationPeriodSubmitter,
    UpdateApplicationPeriodField,
    UpdateApplicationPeriodSubmitter,
} from './applicationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { appHref } from '@/lib/sites/href'
import type { ExpandedApplicationPeriod } from '@/services/applications/periods/types'
import type { ExpandedCommittee } from '@/services/groups/committees/types'

type PropTypes = {
    committees: ExpandedCommittee[]
    period?: ExpandedApplicationPeriod
    closePopUpOnSuccess: string
}

export default function CreateUpdateApplicationPeriodForm({ committees, period, closePopUpOnSuccess }: PropTypes) {
    const settings = {
        refreshOnSuccess: true,
        className: 'min-w-[50vw]',
        closePopUpOnSuccess,
        navigateWith: appHref('/applications'),
    }
    if (!period) {
        return (
            <CreateApplicationPeriodSubmitter title="Legg til ny søknadsperiode" submitText="Lag" {...settings}>
                <ApplicationPeriodFields Field={CreateApplicationPeriodField} committees={committees} />
            </CreateApplicationPeriodSubmitter>
        )
    }
    return (
        <UpdateApplicationPeriodSubmitter
            params={{ name: period.name }}
            defaultValues={{
                name: period.name,
                startDate: period.startDate,
                endDate: period.endDate,
                endPriorityDate: period.endPriorityDate,
                participatingCommitteeIds: period.committeesParticipating.map(cp => cp.committee.id),
            }}
            title={`Oppdater søknadsperiode: ${period.name}`}
            submitText="Oppdater"
            {...settings}
        >
            <ApplicationPeriodFields Field={UpdateApplicationPeriodField} committees={committees} period={period} />
        </UpdateApplicationPeriodSubmitter>
    )
}

function ApplicationPeriodFields({ Field, committees, period }: {
    /** The field of the submitter around these, since creating and updating take the same names. */
    Field: typeof UpdateApplicationPeriodField,
    committees: ExpandedCommittee[],
    period?: ExpandedApplicationPeriod,
}) {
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
