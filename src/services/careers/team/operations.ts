import '@ow-server-only'
import { careersTeamContract } from './contract'
import { careersTeamDepartmentIncluder } from './constants'
import { texts } from './texts'
import { destroyPersons } from './persons/destroyPersons'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import type { ExpandedCareerTeamDepartment } from './types'

export const careersTeamOperations = {
    readDepartments: defineOperation(careersTeamContract.readDepartments, {
        read: true,
        operation: ({ prisma }): Promise<ExpandedCareerTeamDepartment[]> => prisma.careerTeamDepartment.findMany({
            orderBy: { order: 'asc' },
            include: careersTeamDepartmentIncluder,
        }),
    }),

    createDepartment: defineOperation(careersTeamContract.createDepartment, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data }) => {
            const paragraph = await cmsParagraphOperations.create.internalCall({
                data: {},
                prisma,
            })
            return prisma.careerTeamDepartment.create({
                data: { ...data, paragraphId: paragraph.id },
            })
        },
    }),

    updateDepartment: defineOperation(careersTeamContract.updateDepartment, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.careerTeamDepartment.update({
                where: { id: params.departmentId },
                data,
            })
        },
    }),

    moveDepartment: defineOperation(careersTeamContract.moveDepartment, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const department = await prisma.careerTeamDepartment.findUniqueOrThrow({
                where: { id: params.departmentId },
                select: { id: true, order: true },
            })
            const neighbour = await prisma.careerTeamDepartment.findFirst({
                where: { order: data.direction === 'UP' ? { lt: department.order } : { gt: department.order } },
                orderBy: { order: data.direction === 'UP' ? 'desc' : 'asc' },
                select: { id: true, order: true },
            })
            if (!neighbour) throw new ServiceError('BAD PARAMETERS', texts.departmentCannotMove)

            // Swapped by way of -1, since the order is unique.
            await prisma.careerTeamDepartment.update({ where: { id: department.id }, data: { order: -1 } })
            await prisma.careerTeamDepartment.update({ where: { id: neighbour.id }, data: { order: department.order } })
            await prisma.careerTeamDepartment.update({ where: { id: department.id }, data: { order: neighbour.order } })
        },
    }),

    destroyDepartment: defineOperation(careersTeamContract.destroyDepartment, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            await prisma.$transaction(async tx => {
                await destroyPersons(tx, { departmentId: params.departmentId })

                // The paragraph is on the department's side of the relation, so it does not cascade.
                const department = await tx.careerTeamDepartment.delete({
                    where: { id: params.departmentId },
                    select: { paragraphId: true },
                })
                await cmsParagraphOperations.destroy.internalCall({
                    params: { paragraphId: department.paragraphId },
                    prisma: tx,
                })
            })
        },
    }),

    updateDepartmentParagraph: cmsParagraphOperations.updateContent.implement(
        careersTeamContract.updateDepartmentParagraph,
        {
            ownershipCheck: async ({ params, prisma }) => (
                await prisma.careerTeamDepartment.findUnique({
                    where: { paragraphId: params.paragraphId },
                    select: { id: true },
                })
            ) !== null,
        },
    ),
} as const
