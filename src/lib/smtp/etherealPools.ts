import '@ow-server-only'
import { mailPoolOf } from './mailPool'
import logger from '@/lib/logger'
import nodemailer from 'nodemailer'

/** The pools of a test account made at Ethereal, which delivers nothing and shows each mail on a page of its own. */
export async function etherealPools() {
    const testAccount = await nodemailer.createTestAccount()
    const options = {
        pool: true,
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
            user: testAccount.user,
            pass: testAccount.pass
        }
    } as const
    logger.debug('Email setup for development.', { testAccount })

    return { open: () => mailPoolOf(options, testAccount) }
}
