import '@ow-server-only'
import { mailServer, sendsThroughMailServer } from './constants'
import { etherealPools } from '@/lib/smtp/etherealPools'
import { mailServerPools } from '@/lib/smtp/mailServerPools'
import logger from '@/lib/logger'
import type { MailPool, MailServer } from '@/lib/smtp/types'
import type { MailPools, MailSending, OpenPools } from './types'

const isTest = process.env.NODE_ENV === 'test'

const takesAll: MailPool = {
    handOver: () => ({ outcome: 'TAKEN' }),
    close: () => {},
}

export async function openPools(sending: MailSending): Promise<MailPools> {
    if (isTest) return { single: takesAll, bulk: takesAll }

    if (sendsThroughMailServer) {
        logger.debug(`Email setup against ${process.env.EMAIL_SERVER}.`)
        return openPoolsTo(mailServer)(sending)
    }

    const { open } = await etherealPools()
    return { single: open(), bulk: open() }
}

export function openPoolsTo(server: MailServer): OpenPools {
    return ({ server: limits, single, bulk }) => {
        const { open } = mailServerPools(server, limits)
        return { single: open(single), bulk: open(bulk) }
    }
}
