import '@ow-server-only'
import { mailServer } from './constants'
import { etherealPools } from '@/lib/smtp/etherealPools'
import { mailServerPools } from '@/lib/smtp/mailServerPools'
import logger from '@/lib/logger'
import type { MailPool, MailServer } from '@/lib/smtp/types'
import type { MailPools, MailSending, OpenPools } from './types'

const isProd = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'
// A configured server is used in every environment. Without one, development sends through Ethereal.
const hasConfiguredServer = Boolean(process.env.EMAIL_SERVER)

const takesAll: MailPool = {
    handOver: () => ({ outcome: 'TAKEN' }),
    close: () => {},
}

export async function openPools(sending: MailSending): Promise<MailPools> {
    if (isTest) return { single: takesAll, bulk: takesAll }

    if (isProd || hasConfiguredServer) {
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
