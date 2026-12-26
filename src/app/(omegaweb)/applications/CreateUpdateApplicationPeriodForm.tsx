import { CreateApplicationPeriodSubmitter, UpdateApplicationPeriodSubmitter } from './ApplicationSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ExpandedApplicationPeriod } from '@/services/applications/periods/types'
import type { ExpandedCommittee } from '@/services/groups/committees/types'

type PropTypes = {
    committees: (ExpandedCommittee & { group: { pensioned: boolean } })[]
    period?: ExpandedApplicationPeriod
    closePopUpOnSuccess: string
}

export default function CreateUpdateApplicationPeriodForm({ committees, period, closePopUpOnSuccess }: PropTypes) {
    const settings = {
        refreshOnSuccess: true,
        className: 'min-w-[50vw]',
        closePopUpOnSuccess,
    }
    const participatingCommitteeIds = period?.committeesParticipating.map(({ committee }) => committee.id) ?? []
    // A pensioned committee that takes part already stays among the options, since saving without it would delete
    // the applications to it.
    const committeeOptions = committees
        .filter(({ id, group }) => !group.pensioned || participatingCommitteeIds.includes(id))
        .map(({ id, name, group }) => ({ id, name: group.pensioned ? `${name}, pensjonert` : name }))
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
                participatingCommitteeIds,
            }}
            title={`Oppdater søknadsperiode: ${period.name}`}
            submitText="Oppdater"
            props={{ committees: committeeOptions, period: { name: period.name } }}
            {...settings}
        />
    )
}
