'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'

export const { Submitter: CreateTeamDepartmentSubmitter, Field: CreateTeamDepartmentField } = Form.Submitter({
    capability: careersTeamCapabilities.createDepartment,
})

export const {
    Submitter: UpdateTeamDepartmentSubmitter,
    Field: UpdateTeamDepartmentField,
    Editable: UpdateTeamDepartmentEditable,
} = Form.Submitter({
    capability: careersTeamCapabilities.updateDepartment,
})

export const { Submitter: MoveTeamDepartmentSubmitter, Field: MoveTeamDepartmentField } = Form.Submitter({
    capability: careersTeamCapabilities.moveDepartment,
})

export const { Submitter: DestroyTeamDepartmentSubmitter } = Form.Submitter({
    capability: careersTeamCapabilities.destroyDepartment,
})
