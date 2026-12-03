'use client'
import { CreateTeamDepartmentField, CreateTeamDepartmentSubmitter } from './teamDepartmentSubmitters'

export default function AddTeamDepartment() {
    return (
        <CreateTeamDepartmentSubmitter
            editMode
            title="Ny avdeling"
            submitText="Legg til avdeling"
            refreshOnSuccess
            className="max-w-md p-6 border border-dashed border-base-300"
        >
            <CreateTeamDepartmentField kind="string" name="name" label="Navn" />
        </CreateTeamDepartmentSubmitter>
    )
}
