'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'

export const { Submitter: CreateTeamDepartmentSubmitter, Field: CreateTeamDepartmentField } = Form.Submitter({
    capability: careersTeamCapabilities.createDepartment,
})

export const { Submitter: UpdateTeamDepartmentSubmitter, Field: UpdateTeamDepartmentField } = Form.Submitter({
    capability: careersTeamCapabilities.updateDepartment,
})

export const { Submitter: DestroyTeamDepartmentSubmitter } = Form.Submitter({
    capability: careersTeamCapabilities.destroyDepartment,
})
