'use client'
import { controlClassName } from './teamControlClassName'
import { Form } from '@/components/Form/Declared/BoundForm'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

export const CreateTeamPersonSubmitter = Form.Submitter(
    { capability: careersTeamPersonCapabilities.create },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="title" label="Tittel" />
        <Field kind="string" name="email" label="E-post (valgfri)" />
    </>,
)

export const UpdateTeamPersonSubmitter = Form.Submitter(
    { capability: careersTeamPersonCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="title" label="Tittel" />
        <Field kind="string" name="email" label="E-post" />
    </>,
)

export const UpdateTeamPersonImageSubmitter = Form.Submitter(
    { capability: careersTeamPersonCapabilities.updateImage },
    ({ Field }) => <Field kind="file" name="imageFile" label="Portrett" />,
)

export const MoveTeamPersonSubmitter = Form.Submitter(
    { capability: careersTeamPersonCapabilities.move },
    ({ Field }) => ({ label, icon }: { label: string, icon: IconDefinition }) => <>
        <Field kind="hidden" name="direction" label="Retning" />
        <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
            <FontAwesomeIcon icon={icon} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)

export const DestroyTeamPersonSubmitter = Form.Submitter({
    capability: careersTeamPersonCapabilities.destroy,
})
