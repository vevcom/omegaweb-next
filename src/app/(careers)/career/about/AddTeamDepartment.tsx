'use client'
import { CreateTeamDepartmentField, CreateTeamDepartmentSubmitter } from './teamDepartmentSubmitters'
import useEditMode from '@/hooks/useEditMode'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'

export default function AddTeamDepartment() {
    const editable = useEditMode({ capability: careersTeamCapabilities.createDepartment })

    if (!editable) return null
    return (
        <div className="max-w-md p-6 border border-dashed border-base-300">
            <CreateTeamDepartmentSubmitter title="Ny avdeling" submitText="Legg til avdeling" refreshOnSuccess>
                <CreateTeamDepartmentField kind="string" name="name" label="Navn" />
            </CreateTeamDepartmentSubmitter>
        </div>
    )
}
