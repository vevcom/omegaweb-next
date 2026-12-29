'use client'
import { controlClassName } from './teamControlClassName'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

export const CreateTeamPersonSubmitter = Submitter.fromCapability(
    { capability: careersTeamPersonCapabilities.create },
    ({ Field }) => <>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="string" name="title" label={texts.title} />
        <Field kind="string" name="email" label={texts.optionalEmail} />
    </>,
)

export const UpdateTeamPersonSubmitter = Submitter.fromCapability(
    { capability: careersTeamPersonCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="string" name="title" label={texts.title} />
        <Field kind="string" name="email" label={texts.email} />
    </>,
)

export const UpdateTeamPersonImageSubmitter = Submitter.fromCapability(
    { capability: careersTeamPersonCapabilities.updateImage },
    ({ Field }) => <Field kind="file" name="imageFile" label={texts.portrait} />,
)

export const MoveTeamPersonSubmitter = Submitter.fromCapability(
    { capability: careersTeamPersonCapabilities.move },
    ({ Field }) => ({ label, icon }: { label: string, icon: IconDefinition }) => <>
        <Field kind="hidden" name="direction" label={texts.direction} />
        <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
            <FontAwesomeIcon icon={icon} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)

export const DestroyTeamPersonSubmitter = Submitter.fromCapability({
    capability: careersTeamPersonCapabilities.destroy,
})
