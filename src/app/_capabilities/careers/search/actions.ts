'use server'
import { careersSearchOperations } from '@/services/careers/search/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const careersSearchAllAction = makeAction(careersSearchOperations.searchAll)
