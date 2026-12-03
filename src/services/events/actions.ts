'use server'

import { makeAction } from '@/services/serverAction'
import { eventOperations } from '@/services/events/operations'

export const createEventAction = makeAction(eventOperations.create)
