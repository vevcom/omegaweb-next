'use server'
import { applicationOperations } from '@/services/applications/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createApplicationAction = makeAction(applicationOperations.create)

export const destroyApplicationAction = makeAction(applicationOperations.destroy)

export const updateApplicationAction = makeAction(applicationOperations.update)

export const prioritizeApplicationsAction = makeAction(applicationOperations.prioritize)
