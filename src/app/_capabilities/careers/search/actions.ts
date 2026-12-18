'use server'
import { careersSearchOperations } from '@/services/careers/search/operations'
import { makeAction } from '@/services/serverAction'

export const careersSearchAllAction = makeAction(careersSearchOperations.searchAll)
