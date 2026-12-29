import '@ow-server-only'
import { visibilityContract, visibilityInternalContract } from './contract'
import { visibilityLib } from './lib'
import { defineSubOperation } from '@/services/serviceOperation'

export const visibilityOperations = {
    create: defineSubOperation(visibilityInternalContract.create, {
        read: false,
        operation: ({ prisma }) =>
            prisma.visibility.create({ data: {} })
    }),

    /**
     * Creates a visibility that is restricted from the start. Prefer this over create when the
     * caller already knows the requirements: a visibility with no requirements is vacuously true in
     * checkVisibility, so anything created empty is open to everyone until it is updated.
     */
    createWithRequirements: defineSubOperation(visibilityInternalContract.createWithRequirements, {
        read: false,
        operation: ({ prisma, data }) =>
            prisma.visibility.create({
                data: {
                    requirements: { create: visibilityLib.buildRequirementsCreateInput(data.requirements) }
                }
            })
    }),

    destroy: defineSubOperation(visibilityInternalContract.destroy, {
        read: false,
        operation: ({ prisma, params }) =>
            prisma.visibility.delete({ where: { id: params.visibilityId } })
    }),

    /**
     * Makes the requirements of a visibility the ones given. Requirements that are the same as the
     * stored ones are left as they are, so that saving something else along with them writes nothing here.
     */
    update: defineSubOperation(visibilityContract.update, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const { requirements: stored, ...visibility } = await prisma.visibility.findUniqueOrThrow({
                where: { id: params.visibilityId },
                include: { requirements: { include: { conditions: true } } },
            })
            if (visibilityLib.sameRequirements(stored, data.requirements)) return visibility

            // The conditions go with their requirement by cascade.
            await prisma.visibilityRequirement.deleteMany({ where: { visibilityId: params.visibilityId } })
            return await prisma.visibility.update({
                where: { id: params.visibilityId },
                data: { requirements: { create: visibilityLib.buildRequirementsCreateInput(data.requirements) } },
            })
        }
    }),
} as const
