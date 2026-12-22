import { CreateApplicationPeriodSubmitter, UpdateApplicationPeriodSubmitter } from './ApplicationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
    const committeeOptions = committees.map(({ id, name }) => ({ id, name }))
    if (!period) {
        return (
            <Form.Form
                submitter={CreateApplicationPeriodSubmitter}
                title="Legg til ny søknadsperiode"
                submitText="Lag"
                props={{ committees: committeeOptions }}
                {...settings}
            />
        )
    }
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateApplicationPeriodSubmitter, { params: { name: period.name } })}
            defaultValues={{
                name: period.name,
                startDate: period.startDate,
                endDate: period.endDate,
                endPriorityDate: period.endPriorityDate,
                participatingCommitteeIds: period.committeesParticipating.map(cp => cp.committee.id),
            }}
            title={`Oppdater søknadsperiode: ${period.name}`}
            submitText="Oppdater"
            props={{ committees: committeeOptions, period: { name: period.name } }}
            {...settings}
        />
    )
}
