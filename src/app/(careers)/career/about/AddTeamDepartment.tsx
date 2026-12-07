'use client'
import { CreateTeamDepartmentSubmitter } from './TeamDepartmentSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

export default function AddTeamDepartment() {
    return (
        <Form.Form
            submitter={CreateTeamDepartmentSubmitter}
            editMode
            title="Ny avdeling"
            submitText="Legg til avdeling"
            refreshOnSuccess
            className="max-w-md p-6 border border-dashed border-base-300"
        />
    )
}
