import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { Locker, Prisma } from '@/prisma-generated-pn-types'

export const lockerReservationIncluder = {
    LockerReservation: {
        where: {
            active: true
        },
        select: {
            id: true,
            endDate: true,
            group: {
                include: {
                    class: true,
                    committee: true,
                    interestGroup: true,
                    manualGroup: true,
                    omegaMembershipGroup: true,
                    studyProgramme: true,
                    revueSubGroup: { include: { revueGroup: { select: { name: true } } } },
                }
            },
            user: {
                select: {
                    id: true,
                    firstname: true,
                    lastname: true
                }
            }
        }
    }
} satisfies Prisma.LockerInclude

export const lockerPageOrder: SortKeys<
    Pick<Locker, 'id'>,
    Prisma.LockerWhereInput,
    Prisma.LockerOrderByWithRelationInput
> = [
    { cursor: 'id', column: <At>(id: At) => ({ id }) },
]
