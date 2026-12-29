'use client'
import { Form } from '@/components/Form/Form'
import type { MoveTeamDepartmentSubmitter } from './TeamDepartmentSubmitters'
import type { Submitter } from '@/components/Submitter/Submitter'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    /** The move of a department or of a person, which are of one type, bound to what it moves. */
    submitter: ReturnType<typeof Submitter.bind<typeof MoveTeamDepartmentSubmitter, 'params'>>
    direction: 'UP' | 'DOWN'
    disabled: boolean
    label: string
    icon: IconDefinition
}

/**
 * A move is a form whose one value, the direction, is given and not shown. Its error is shown under
 * the row, over what is below it, so the row keeps its height.
 */
export default function MoveButton({ submitter, direction, disabled, label, icon }: PropTypes) {
    return (
        <Form.Form
            submitter={submitter}
            props={{ label, icon }}
            defaultValues={{ direction }}
            disabled={disabled}
            submitButton={false}
            refreshOnSuccess
            className="flex flex-col w-auto!"
        />
    )
}
