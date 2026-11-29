'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'

export const [CreateTeamDepartmentSubmitter, CreateTeamDepartmentField] = Form.Submitter({
    capability: careersTeamCapabilities.createDepartment,
})

export const [UpdateTeamDepartmentSubmitter, UpdateTeamDepartmentField] = Form.Submitter({
    capability: careersTeamCapabilities.updateDepartment,
})

export const [DestroyTeamDepartmentSubmitter] = Form.Submitter({
    capability: careersTeamCapabilities.destroyDepartment,
})
