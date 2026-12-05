'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

/** The look of the buttons that edit a person: the pencil and the moves. */
export const controlClassName = buttonClassName({
    variant: 'icon',
    color: 'neutral',
    className: 'bg-base-300! rounded-full!',
})

export const CreateTeamPersonSubmitter = Form.NewSubmitter(
    { capability: careersTeamPersonCapabilities.create },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="title" label="Tittel" />
        <Field kind="string" name="email" label="E-post (valgfri)" />
    </>,
)

export const UpdateTeamPersonSubmitter = Form.NewSubmitter(
    { capability: careersTeamPersonCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="title" label="Tittel" />
        <Field kind="string" name="email" label="E-post" />
    </>,
)

export const UpdateTeamPersonImageSubmitter = Form.NewSubmitter(
    { capability: careersTeamPersonCapabilities.updateImage },
    ({ Field }) => <Field kind="file" name="imageFile" label="Portrett" />,
)

export const MoveTeamPersonSubmitter = Form.NewSubmitter(
    { capability: careersTeamPersonCapabilities.move },
    ({ Field }) => ({ label, icon }: { label: string, icon: IconDefinition }) => <>
        <Field kind="hidden" name="direction" label="Retning" />
        <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
            <FontAwesomeIcon icon={icon} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)

export const DestroyTeamPersonSubmitter = Form.NewSubmitter({
    capability: careersTeamPersonCapabilities.destroy,
})
