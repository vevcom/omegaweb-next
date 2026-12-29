import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import logger from '@/lib/logger'
import { defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { afterAll, beforeAll, expect, test } from '@jest/globals'
import winston from 'winston'
import { Writable } from 'stream'

const reading = { authorizer: Require.nothing() }
const innerContract = defineContract('logsInner', { read: reading })
const outerContract = defineContract('logsOuter', { read: reading, fail: reading })

const readInner = defineOperation(innerContract.read, {
    read: true,
    operation: () => {
        logger.info('in the inner')
        return 'read'
    },
})
const readOuter = defineOperation(outerContract.read, {
    read: true,
    operation: async () => {
        await readInner.internalCall({})
        logger.info('in the outer', { given: 1 })
        return 'read'
    },
})
const failOuter = defineOperation(outerContract.fail, {
    read: true,
    operation: () => {
        throw new TypeError('in what fails')
    },
})

const lines: unknown[] = []
const transport = new winston.transports.Stream({
    format: winston.format.json(),
    stream: new Writable({
        write: (line, _, done) => {
            lines.push(JSON.parse(String(line)))
            done()
        },
    }),
})

beforeAll(() => {
    logger.add(transport)
})
afterAll(() => {
    logger.remove(transport)
})

test('a line that is logged says the service and the operation it was logged in', async () => {
    logger.info('before')
    await readOuter({ session: Session.empty() })
    await expect(failOuter.internalCall({})).rejects.toThrow()

    expect(lines).toEqual([
        { level: 'info', message: 'before' },
        { level: 'info', message: 'in the inner', service: 'logsInner', operation: 'read' },
        { level: 'info', message: 'in the outer', given: 1, service: 'logsOuter', operation: 'read' },
        expect.objectContaining({ level: 'error', service: 'logsOuter', operation: 'fail' }),
    ])
})
