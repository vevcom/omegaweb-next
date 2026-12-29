import '@ow-server-only'
import { careersTeamContract } from './contract'
import { destroyPersons } from './persons/destroyPersons'
import { withImage } from './persons/withImage'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import type { ExpandedCareerTeamDepartment } from './types'

export const careersTeamOperations = {
    readDepartments: defineOperation(careersTeamContract.readDepartments, {
        read: true,
        operation: async ({ prisma }): Promise<ExpandedCareerTeamDepartment[]> => {
            const departments = await prisma8Of(prisma).orm.public.CareerTeamDepartment
                .include('paragraph')
                .include('persons', persons => persons.with(withImage).orderBy(({ order }) => order.asc()))
                .orderBy(({ order }) => order.asc())
                .all()
            return departments.map(department => linked('CareerTeamDepartment', department))
        },
    }),

    createDepartment: defineOperation(careersTeamContract.createDepartment, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const paragraph = await cmsParagraphOperations.create.internalCall({
                data: {},
                prisma,
            })
            return await prisma8Of(prisma).orm.public.CareerTeamDepartment.create({ ...data, paragraphId: paragraph.id })
        },
    }),

    updateDepartment: defineOperation(careersTeamContract.updateDepartment, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const { CareerTeamDepartment } = prisma8Of(prisma).orm.public
            await orNotFound(
                CareerTeamDepartment.whereUnique({ id: params.departmentId }).select('id').updateFirst(data)
            )
        },
    }),

    moveDepartment: defineOperation(careersTeamContract.moveDepartment, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const departments = prisma8Of(prisma).orm.public.CareerTeamDepartment.select('id', 'order')
            const department = departments.whereUnique({ id: params.departmentId })
            const { order } = await department.firstOrThrow()
            const neighbour = await departments
                .where(other => (data.direction === 'UP' ? other.order.lt(order) : other.order.gt(order)))
                .orderBy(other => (data.direction === 'UP' ? other.order.desc() : other.order.asc()))
                .first()
            if (!neighbour) throw new ServiceError('BAD PARAMETERS', 'Avdelingen kan ikke flyttes dit')

            // Swapped by way of -1, since the order is unique.
            await orNotFound(department.updateFirst({ order: -1 }))
            await orNotFound(departments.whereUnique({ id: neighbour.id }).updateFirst({ order }))
            await orNotFound(department.updateFirst({ order: neighbour.order }))
        },
    }),

    destroyDepartment: defineOperation(careersTeamContract.destroyDepartment, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            await prisma.$transaction(async tx => {
                await destroyPersons(tx, { departmentId: params.departmentId })

                // The paragraph is on the department's side of the relation, so it does not cascade.
                const { CareerTeamDepartment } = prisma8Of(tx).orm.public
                const { paragraphId } = await orNotFound(
                    CareerTeamDepartment.whereUnique({ id: params.departmentId }).select('paragraphId').deleteFirst()
                )
                await cmsParagraphOperations.destroy.internalCall({ params: { paragraphId }, prisma: tx })
            })
        },
    }),

    updateDepartmentParagraph: cmsParagraphOperations.updateContent.implement(
        careersTeamContract.updateDepartmentParagraph,
        {
            ownershipCheck: async ({ params, prisma }) => (
                await prisma8Of(prisma).orm.public.CareerTeamDepartment
                    .where({ paragraphId: params.paragraphId })
                    .select('id')
                    .first()
            ) !== null,
        },
    ),
} as const
