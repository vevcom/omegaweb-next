'use client'
import { controlClassName } from './teamControlClassName'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

export const CreateTeamDepartmentSubmitter = Submitter.fromCapability(
    { capability: careersTeamCapabilities.createDepartment },
    ({ Field }) => <Field kind="string" name="name" label={texts.name} />,
)

export const UpdateTeamDepartmentSubmitter = Submitter.fromCapability(
    { capability: careersTeamCapabilities.updateDepartment },
    ({ Field }) => <Field kind="string" name="name" label={texts.name} />,
)

export const MoveTeamDepartmentSubmitter = Submitter.fromCapability(
    { capability: careersTeamCapabilities.moveDepartment },
    ({ Field }) => ({ label, icon }: { label: string, icon: IconDefinition }) => <>
        <Field kind="hidden" name="direction" label={texts.direction} />
        <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
            <FontAwesomeIcon icon={icon} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)

export const DestroyTeamDepartmentSubmitter = Submitter.fromCapability({
    capability: careersTeamCapabilities.destroyDepartment,
})
