import '@ow-server-only'
import { careersTeamPersonContract } from './contract'
import { careerTeamImageCollection } from './careerTeamImageCollection'
import { destroyPersons } from './destroyPersons'
import { withImage } from './withImage'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { imageUploadTransaction } from '@/services/images/subservice/constants'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'

export const careersTeamPersonOperations = {
    create: defineOperation(careersTeamPersonContract.create, {
        read: false,
        operation: async ({ prisma, params, data }) => await prisma8Of(prisma).orm.public.CareerTeamPerson
            .with(withImage)
            .create({ ...data, departmentId: params.departmentId }),
    }),

    update: defineOperation(careersTeamPersonContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.CareerTeamPerson
                .with(withImage)
                .whereUnique({ id: params.personId })
                .updateFirst(data)
        ),
    }),

    updateImage: defineOperation(careersTeamPersonContract.updateImage, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const image = await prisma.$transaction(async tx => {
                const person = prisma8Of(tx).orm.public.CareerTeamPerson.whereUnique({ id: params.personId })
                const { name, imageId } = await person.select('name', 'imageId').firstOrThrow()
                const uploadedImage = await careerTeamImageCollection.internal.uploadImage.internalCall({
                    prisma: tx,
                    data: {
                        imageFile: data.imageFile,
                        imageName: 'Portrett',
                        imageAlt: `Portrett av ${name}`.slice(0, 100),
                    },
                })
                await orNotFound(person.select('id').updateFirst({ imageId: uploadedImage.id }))
                if (imageId !== null) {
                    await careerTeamImageCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId },
                    })
                }
                return uploadedImage
            }, imageUploadTransaction)
            return image
        },
    }),

    destroy: defineOperation(careersTeamPersonContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            await prisma.$transaction(tx => destroyPersons(tx, { id: params.personId }))
        },
    }),

    move: defineOperation(careersTeamPersonContract.move, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const persons = prisma8Of(prisma).orm.public.CareerTeamPerson.select('id', 'order', 'departmentId')
            const person = persons.whereUnique({ id: params.personId })
            const { order, departmentId } = await person.firstOrThrow()
            const neighbour = await persons
                .where({ departmentId })
                .where(other => (data.direction === 'UP' ? other.order.lt(order) : other.order.gt(order)))
                .orderBy(other => (data.direction === 'UP' ? other.order.desc() : other.order.asc()))
                .first()
            if (!neighbour) throw new ServiceError('BAD PARAMETERS', 'Personen kan ikke flyttes dit')

            // Swapped by way of -1, since the order is unique within the department.
            await orNotFound(person.updateFirst({ order: -1 }))
            await orNotFound(persons.whereUnique({ id: neighbour.id }).updateFirst({ order }))
            await orNotFound(person.updateFirst({ order: neighbour.order }))
        },
    }),

    imageCollection: careerTeamImageCollection,
} as const
