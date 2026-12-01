'use server'
import { eventOperations } from '@/services/events/operations'
import { makeAction } from '@/services/serverAction'

export const saveEventSetupAction = makeAction(eventOperations.saveSetup)
export const setEventPublishedAction = makeAction(eventOperations.setPublished)
