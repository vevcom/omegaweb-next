import '@ow-server-only'
import { permissionConfig } from './constants'
import { holdsPermissionWhere } from './holdsPermissionWhere'
import { ServiceError } from '@/services/error'
import { userPartitions } from '@/services/users/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

/**
 * Makes a change that may take permissions from users, and refuses it when it takes away the last user who can give a
 * group permissions on the site: one who is not archived and holds both permissions its page asks for. The changes wait
 * for each other at the rows that give the two, so each counts what the one before it left. The caller locks the row of
 * the group first, and rolls the change back by letting the refusal through.
 */
export async function keepAdministrator<Result>(prisma: Prisma.TransactionClient, change: () => Promise<Result>) {
    await prisma.$queryRaw`
        SELECT "groupId" FROM "GroupPermission" WHERE permission IN ('PERMISSION_ADMIN', 'PERMISSION_USE')
        ORDER BY "groupId", permission FOR UPDATE
    `
    const hadAdministrator = await hasAdministrator(prisma)
    const result = await change()
    if (!hadAdministrator || await hasAdministrator(prisma)) return result

    const both = `«${permissionConfig.PERMISSION_ADMIN.name}» og «${permissionConfig.PERMISSION_USE.name}»`
    throw new ServiceError(
        'BAD PARAMETERS',
        `Da ville ingen lenger hatt både ${both}, og ingen kunne gitt dem tilbake. `
            + 'Gi begge til en annen gruppe med aktive medlemmer først.',
    )
}

/** Neither of the two can be a default permission. */
async function hasAdministrator(prisma: Prisma.TransactionClient) {
    return await prisma.user.findFirst({
        where: {
            ...userPartitions.unarchived,
            AND: [holdsPermissionWhere('PERMISSION_ADMIN', []), holdsPermissionWhere('PERMISSION_USE', [])],
        },
        select: { id: true },
    }) !== null
}
