'use server'
import { mailInboxOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const replyToInboxMailAction = makeAction(mailInboxOperations.reply)
export const readInboxMailsAction = makeAction(mailInboxOperations.readMails)
