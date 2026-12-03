'use server'

import { makeAction } from '@/services/serverAction'
import { eventOperations } from '@/services/events/operations'

export const createEventAction = makeAction(eventOperations.create)

export const destroyEventAction = makeAction(eventOperations.destroy)

export const readArchivedEventsPageAction = makeAction(eventOperations.readManyArchivedPage)
