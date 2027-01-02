import '@ow-server-only'
import { specialOidcRoleContract, specialOidcRoleInternalContract } from './contract'
import { implementOidcRoleOperations } from './implement'
import { oidcRoleWithGroupsIncluder, withGroupsNamed } from './withGroups'
import { defineSubOperation } from '@/services/serviceOperation'
import type { ImplementedOidcRoleGroups, OidcRoleAuthorizer } from './implement'
import type { SpecialOidcRoleDeclaration } from './types'
import type { Prisma, SpecialOidcRole } from '@/prisma-generated-pn-types'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/**
 * A role declared in code by the service that owns it, from that service's {@link specialOidcRoleEntries}. On the
 * site only its groups are chosen. The roles are known by their place in `specialOidcRoles` alone.
 */
export function implementSpecialOidcRole<
    Special extends SpecialOidcRole, ReadMark, GroupsMark, ConnectMark, DisconnectMark,
>(
    entries: ImplementedSpecialOidcRole<ReadMark, GroupsMark, ConnectMark, DisconnectMark>,
    { special, description, administersBy, alwaysHas }: SpecialOidcRoleDeclaration & { special: Special },
) {
    /** Makes the row, or brings its description in line with the code. Two at once make one row. */
    const generateFromDeclaration = defineSubOperation(specialOidcRoleInternalContract.generateFromDeclaration, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma }) => {
            await renameDynamicRoleNamed(prisma, special)
            await prisma.oidcRole.createMany({ data: { special, name: special, description }, skipDuplicates: true })
            await prisma.oidcRole.updateMany({ where: { special }, data: { description } })
        },
    })

    /** The role with its groups. Whatever reads it first makes its row. */
    const readRole = async ({ prisma }: { prisma: PrismaPossibleTransaction<false> }) => {
        let role = await prisma.oidcRole.findFirst({ where: { special, description }, include: oidcRoleWithGroupsIncluder })
        if (!role) {
            await generateFromDeclaration.internalCall({ prisma })
            // Whatever its description: while a release rolls out, a pod of the former one may have written its own again.
            role = await prisma.oidcRole.findFirstOrThrow({ where: { special }, include: oidcRoleWithGroupsIncluder })
        }
        return { ...withGroupsNamed(role), special, administersBy, alwaysHas }
    }

    return {
        special,
        alwaysHas,
        read: defineSubOperation(specialOidcRoleContract.read, { read: true, operation: readRole })
            .implement(entries.read, { ownershipCheck: () => true }),
        groups: implementOidcRoleOperations(entries.groups, { ownsRoles: { special } }),
        internal: {
            read: defineSubOperation(specialOidcRoleInternalContract.read, { read: true, operation: readRole }),
            /** For `Require.oidcRole`. It makes no row: a role that has none has no groups. */
            readGroupIds: defineSubOperation(specialOidcRoleInternalContract.readGroupIds, {
                read: true,
                operation: async ({ prisma }) => (await prisma.oidcRoleGroup.findMany({
                    where: { role: { special } }, select: { groupId: true },
                })).map(({ groupId }) => groupId),
            }),
        },
    } as const
}

/**
 * A dynamic role may have had the name before the code did. It keeps its groups and its services under another name,
 * so none of them has or reads the special role without its administrators choosing it. No role made on the site can
 * have a hyphen in its name, so the new name is never taken.
 */
async function renameDynamicRoleNamed(prisma: Prisma.TransactionClient, name: string) {
    const role = await prisma.oidcRole.findFirst({ where: { name, special: null }, select: { id: true } })
    if (role) await prisma.oidcRole.updateMany({ where: { id: role.id, name }, data: { name: `${name}-${role.id}` } })
}

type ImplementedSpecialOidcRole<ReadMark, GroupsMark, ConnectMark, DisconnectMark> = {
    readonly read: ImplementedEntry<typeof specialOidcRoleContract.read, ReadMark, OidcRoleAuthorizer, undefined>,
    readonly groups: ImplementedOidcRoleGroups<GroupsMark, ConnectMark, DisconnectMark>,
}
