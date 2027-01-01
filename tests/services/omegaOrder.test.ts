import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Smorekopp } from '@/services/error'
import logger from '@/lib/logger'
import { expect, jest, test } from '@jest/globals'

test('the current order of Omega is not found when there is none, and that is logged', async () => {
    // The groups of the seed hold the orders, so none is deleted here.
    const find = jest.spyOn(prisma.omegaOrder, 'findFirst').mockResolvedValue(null)
    const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)

    await expect(omegaOrderOperations.readCurrent.internalCall({})).rejects.toThrow(new Smorekopp('NOT FOUND'))
    expect(logged.mock.calls).toEqual([[expect.stringContaining('no current order')]])

    find.mockRestore()
    logged.mockRestore()
})
