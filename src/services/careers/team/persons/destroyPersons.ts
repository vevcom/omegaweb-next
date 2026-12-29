import '@ow-server-only'
import { careerTeamImageCollection } from './careerTeamImageCollection'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { Prisma } from '@/prisma-generated-pn-types'

/** Deletes the persons and their portraits. */
export async function destroyPersons(tx: Prisma.TransactionClient, which: { id: number } | { departmentId: number }) {
    const persons = await prisma8Of(tx).orm.public.CareerTeamPerson.where(which).select('imageId').deleteAll()
    for (const { imageId } of persons) {
        if (imageId === null) continue
        await careerTeamImageCollection.internal.destroyImage.internalCall({ prisma: tx, params: { imageId } })
    }
}
