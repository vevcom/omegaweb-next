'use client'
import { Form } from '@/components/Form/Form'
import { jobAdDeadlineKindOptions } from '@/services/careers/jobAds/constants'
import type { JobAdField } from './JobAdSubmitters'
import type { JobAdDeadlineKind } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

// `Show` is written out by its use, since that of one form does not fit one typed by the other's.
type DeadlineMembers = {
    Field: JobAdField,
    Show: (props: { field: 'deadlineKind', is: JobAdDeadlineKind, children: ReactNode }) => ReactNode,
}

const kindsWithLastActiveDay = ['AS_SOON_AS_POSSIBLE', 'ROLLING'] as const

/** The kind of the deadline, and the date that counts for the kind chosen. */
export default function JobAdDeadlineFields({ members: { Field, Show } }: { members: DeadlineMembers }) {
    return <>
        <Field kind="select" name="deadlineKind" label="Frist" options={jobAdDeadlineKindOptions} />
        <Show field="deadlineKind" is="DATE">
            <Field kind="date" name="applicationDeadline" label="Søknadsfrist" includeTime />
        </Show>
        {kindsWithLastActiveDay.map(kind => (
            <Show key={kind} field="deadlineKind" is={kind}>
                <Field kind="date" name="lastActiveDay" label="Siste aktive dag (valgfri)" />
                <Form.Text className="text-s text-base-content/80">
                    Annonsen blir inaktiv etter denne dagen. Dagen vises bare for de som kan redigere annonsen.
                </Form.Text>
            </Show>
        ))}
    </>
}
