'use client'
import { controlClassName } from './teamControlClassName'
import { Form } from '@/components/Form/Declared/BoundForm'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

export const CreateTeamDepartmentSubmitter = Form.Submitter(
    { capability: careersTeamCapabilities.createDepartment },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const UpdateTeamDepartmentSubmitter = Form.Submitter(
    { capability: careersTeamCapabilities.updateDepartment },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const MoveTeamDepartmentSubmitter = Form.Submitter(
    { capability: careersTeamCapabilities.moveDepartment },
    ({ Field }) => ({ label, icon }: { label: string, icon: IconDefinition }) => <>
        <Field kind="hidden" name="direction" label="Retning" />
        <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
            <FontAwesomeIcon icon={icon} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)

export const DestroyTeamDepartmentSubmitter = Form.Submitter({
    capability: careersTeamCapabilities.destroyDepartment,
})
