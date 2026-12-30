import { DEV_COMMITTEE_SHORT_NAME } from './seedDevGroups'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Marks the dev committee's account (see seedDevGroups) as the one cabin bookings are paid into,
 * so bookings can be paid for in dev without first linking an account on the booking page. An
 * account that already holds the role keeps it, since it may have been chosen on the page.
 */
export const seedDevCabinLedgerAccount = defineSeedOperation(async (prisma: PrismaClient) => {
    const { GroupLedgerAccount, LedgerAccount } = prisma8Of(prisma).orm.public
    const existing = await LedgerAccount.where({ special: 'CABIN' }).select('id').first()
    if (existing) return

    const committeeAccount = await GroupLedgerAccount
        .where(({ group }) => group.some(({ committee }) => committee.some({ shortName: DEV_COMMITTEE_SHORT_NAME })))
        .select('ledgerAccountId')
        .orderBy(({ id }) => id.asc())
        .first()
    if (!committeeAccount) throw new Error(`The dev committee ${DEV_COMMITTEE_SHORT_NAME} has no ledger account.`)

    await orNotFound(LedgerAccount
        .whereUnique({ id: committeeAccount.ledgerAccountId })
        .select('id')
        .updateFirst({ special: 'CABIN' }))
})
