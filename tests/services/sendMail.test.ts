import { sendMailOperations } from '@/services/mail/send/operations'
import { recordSentMail } from 'tests/utils'
import { beforeEach, describe, expect, test } from '@jest/globals'

let sentMail: ReturnType<typeof recordSentMail>

beforeEach(() => {
    sentMail = recordSentMail()
})

describe('sending mail', () => {
    test('a system mail goes to one address from the address no one answers', async () => {
        await sendMailOperations.sendSystemMail.internalCall({
            data: { to: 'noen@example.com', subject: 'Glemt passord', body: '<p>Hei</p>' },
        })

        expect(sentMail).toHaveBeenCalledTimes(1)
        expect(sentMail.mock.calls[0][0]).toEqual({
            to: 'noen@example.com',
            subject: 'Glemt passord',
            from: 'noreply@omega.ntnu.no',
            html: '<p>Hei</p>',
        })
    })

    test('a system mail to something that is no address is refused', async () => {
        await expect(sendMailOperations.sendSystemMail.internalCall({
            data: { to: 'ikke-en-adresse', subject: 'Glemt passord', body: '<p>Hei</p>' },
        })).rejects.toThrow()
        expect(sentMail).not.toHaveBeenCalled()
    })
})
