import { CreateApplicationPeriodSubmitter, UpdateApplicationPeriodSubmitter } from './ApplicationSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ParticipatingCommittee } from './ApplicationSubmitters'
import type { ExpandedApplicationPeriod } from '@/services/applications/periods/types'
import type { ExpandedCommittee } from '@/services/groups/committees/types'

type PropTypes = {
    committees: (ExpandedCommittee & { group: { pensioned: boolean } })[]
    closePopUpOnSuccess: string
} & ({ period?: undefined } | {
    period: ExpandedApplicationPeriod
    participating: ParticipatingCommittee[]
})

export default function CreateUpdateApplicationPeriodForm({ committees, closePopUpOnSuccess, ...change }: PropTypes) {
    const settings = {
        refreshOnSuccess: true,
        className: 'min-w-[50vw]',
        closePopUpOnSuccess,
    }
    const participatingCommitteeIds = change.period?.committeesParticipating.map(({ committee }) => committee.id) ?? []
    // A pensioned committee that takes part already stays among the options, since saving without it would delete
    // the applications to it.
    const committeeOptions = committees
        .filter(({ id, group }) => !group.pensioned || participatingCommitteeIds.includes(id))
        .map(({ id, name, group }) => ({ id, name: group.pensioned ? `${name}, pensjonert` : name }))
    if (!change.period) {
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
    const { period, participating } = change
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
            submitButton={false}
            props={{ committees: committeeOptions, participating }}
            {...settings}
        />
    )
}
