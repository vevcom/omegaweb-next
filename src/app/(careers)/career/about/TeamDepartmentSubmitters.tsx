'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

/** The look of the buttons that edit a department: the pencil and the moves. */
export const controlClassName = buttonClassName({
    variant: 'icon',
    color: 'neutral',
    className: 'bg-base-300! rounded-full!',
})

export const CreateTeamDepartmentSubmitter = Form.NewSubmitter(
    { capability: careersTeamCapabilities.createDepartment },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const UpdateTeamDepartmentSubmitter = Form.NewSubmitter(
    { capability: careersTeamCapabilities.updateDepartment },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const MoveTeamDepartmentSubmitter = Form.NewSubmitter(
    { capability: careersTeamCapabilities.moveDepartment },
    ({ Field }) => ({ label, icon }: { label: string, icon: IconDefinition }) => <>
        <Field kind="hidden" name="direction" label="Retning" />
        <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
            <FontAwesomeIcon icon={icon} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)

export const DestroyTeamDepartmentSubmitter = Form.NewSubmitter({
    capability: careersTeamCapabilities.destroyDepartment,
})
