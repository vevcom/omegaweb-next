'use server'
import { careersTeamOperations } from '@/services/careers/team/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createCareersTeamDepartmentAction = makeAction(careersTeamOperations.createDepartment)
export const updateCareersTeamDepartmentAction = makeAction(careersTeamOperations.updateDepartment)
export const moveCareersTeamDepartmentAction = makeAction(careersTeamOperations.moveDepartment)
export const destroyCareersTeamDepartmentAction = makeAction(careersTeamOperations.destroyDepartment)
export const updateCareersTeamDepartmentParagraphAction = makeAction(careersTeamOperations.updateDepartmentParagraph)
