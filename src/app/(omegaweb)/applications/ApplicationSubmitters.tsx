'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { applicationCapabilities } from '@/capabilities/applications/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { applicationRoutes } from '@/app/(omegaweb)/applications/routes'
import { listInWords } from '@/lib/listInWords'
import type { ExpandedCommittee } from '@/services/groups/committees/types'

type ApplicationPeriodProps = {
    committees: Pick<ExpandedCommittee, 'id' | 'name'>[],
}

export type ParticipatingCommittee = {
    committeeId: number,
    name: string,
    applicationCount: number,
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
    members => ({ participating, ...props }: ApplicationPeriodProps & { participating: ParticipatingCommittee[] }) => <>
        <ApplicationPeriodFields members={members} props={props} />
        <members.Values of={['participatingCommitteeIds']}>{([chosen]) => {
            const removed = participating.filter(({ committeeId }) => chosen && !chosen.includes(committeeId))
            return <>
                {removed.length > 0 && <Form.Text className="text-error">
                    <p>Fjerner du en komité, slettes alle søknadene til komitéen!</p>
                </Form.Text>}
                <Form.SubmitButton confirmation={{ confirm: removed.length > 0, text: removalQuestion(removed) }}>
                    Oppdater
                </Form.SubmitButton>
            </>
        }}</members.Values>
    </>,
)

export const RemoveAllApplicationTextsSubmitter = Submitter.fromCapability({
    capability: applicationPeriodCapabilities.removeAllApplicationTexts,
})

export const DestroyApplicationPeriodSubmitter = Submitter.fromCapability({
    capability: applicationPeriodCapabilities.destroy,
    navigateOnSuccess: () => applicationRoutes.list.href,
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
function ApplicationPeriodFields({ members: { Field }, props: { committees } }: ApplicationPeriodFieldsProps) {
    return <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="date" name="startDate" label="Starttid" includeTime required />
        <Field kind="date" name="endDate" label="Sluttid" includeTime required />
        <Field kind="date" name="endPriorityDate" label="Frist for prioritering" includeTime required />
        <h3>Komitéer som deltar i søknadsperioden</h3>
        <Field
            kind="choices"
            name="participatingCommitteeIds"
            label="Deltakende komitéer"
            options={committees.map(committee => ({ value: committee.id, label: committee.name }))}
        />
    </>
}

/** The page of a period is named by the period, so a save goes to it by the name saved. */
function periodBySavedName(saved: Record<string, unknown>) {
    return typeof saved.name === 'string' ? applicationRoutes.period({ name: saved.name }).href : null
}

function removalQuestion(removed: ParticipatingCommittee[]) {
    const committees = removed.map(({ name, applicationCount }) => `${name} (${applicationsText(applicationCount)})`)
    const cmsParts = removed.length === 1 ? 'komitéens tekst og video' : 'komitéenes tekster og videoer'
    return `Er du sikker på at du vil fjerne ${listInWords(committees)} fra søknadsperioden? `
        + `Alle søknadene dit slettes, sammen med ${cmsParts} for perioden. Dette kan ikke angres!`
}

function applicationsText(count: number) {
    if (count === 0) return 'ingen søknader'
    return count === 1 ? '1 søknad' : `${count} søknader`
}
