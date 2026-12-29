import '@ow-server-only'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

/**
 * Closes the gaps deleting applications leaves in the priorities of the given users, so each
 * user's applications in the period run 1..n again.
 */
export async function renumberApplicationPriorities(
    prisma: PrismaPossibleTransaction<false>,
    { applicationPeriodId, userIds }: { applicationPeriodId: number, userIds: number[] },
) {
    const { Application } = prisma8Of(prisma).orm.public
    const applications = await Application
        .where({ applicationPeriodId })
        .where(({ userId }) => userId.in(userIds))
        .select('id', 'userId', 'priority')
        .orderBy([({ userId }) => userId.asc(), ({ priority }) => priority.asc()])
        .all()

    const nextPriority = new Map<number, number>()
    const moves = applications.flatMap(application => {
        const priority = (nextPriority.get(application.userId) ?? 0) + 1
        nextPriority.set(application.userId, priority)
        return application.priority === priority ? [] : [{ id: application.id, priority }]
    })

    // One at a time: (userId, applicationPeriodId, priority) is unique, and every move goes down
    // into the slot the move before it just left free.
    for (const { id, priority } of moves) {
        await orNotFound(Application.whereUnique({ id }).updateFirst({ priority }))
    }
}
