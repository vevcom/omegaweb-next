'use client'
import { CreateTeamDepartmentSubmitter } from './TeamDepartmentSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'

export default function AddTeamDepartment() {
    return (
        <Form.Form
            submitter={CreateTeamDepartmentSubmitter}
            editMode
            title={texts.newDepartment}
            submitText={texts.addDepartment}
            refreshOnSuccess
            className="max-w-md p-6 border border-dashed border-base-300"
        />
    )
}
