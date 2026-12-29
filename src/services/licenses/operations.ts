import '@ow-server-only'
import { licenseContract, licenseInternalContract } from './contract'
import { standardLicensesConfig, type StandardLicenseName } from './constants'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'

const generateStandardLicense = defineSubOperation(licenseInternalContract.generateStandardLicense, {
    read: false,
    operation: async ({ prisma, params }) => {
        const licenseConfig = getStandardLicenseConfig(params.standardLicenseName)

        return await prisma8Of(prisma).orm.public.License.upsert({
            create: {
                name: licenseConfig.name,
                link: licenseConfig.link,
            },
            update: {
                link: licenseConfig.link,
            },
            conflictOn: ['name'],
        })
    }
})

const readStandardLicense = defineSubOperation(licenseInternalContract.readStandardLicense, {
    read: true,
    operation: async ({ prisma, params }) => {
        const standardLicense = prisma8Of(prisma).orm.public.License.where({ name: params.standardLicenseName })
        const license = await standardLicense.first()

        if (license) return license

        try {
            return await generateStandardLicense.internalCall({
                prisma,
                params: { standardLicenseName: params.standardLicenseName }
            })
        } catch (error) {
            // Handle race condition.
            // Just in case two concurrent callers tried at the same time
            if (error instanceof ServiceError && error.errorCode === 'DUPLICATE') {
                return await standardLicense.firstOrThrow()
            }
            throw error
        }
    },
})

export const licenseOperations = {
    create: defineOperation(licenseContract.create, {
        read: false,
        operation: async ({ prisma, data }) => await prisma8Of(prisma).orm.public.License.create(data),
    }),
    readAll: defineOperation(licenseContract.readAll, {
        read: true,
        operation: async ({ prisma }) => await prisma8Of(prisma).orm.public.License.all()
    }),
    destroy: defineOperation(licenseContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const license = prisma8Of(prisma).orm.public.License.whereUnique({ id: params.id })
            const { images } = await license.select('id').include('images', held => held.count()).firstOrThrow()
            if (images > 0) {
                throw new ServiceError(
                    'UNPERMITTED CASCADE',
                    'Lisensen har bilder tilknyttet - slett bildene først eller endre lisensen på bildene'
                )
            }

            await orNotFound(license.deleteFirst())
        }
    }),
    update: defineOperation(licenseContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await orNotFound(prisma8Of(prisma).orm.public.License.whereUnique({ id: params.id }).updateFirst(data))
        }
    }),
    internal: {
        generateStandardLicense,
        readStandardLicense,
    },
} as const

function getStandardLicenseConfig(standardLicenseName: StandardLicenseName) {
    const licenseConfig = standardLicensesConfig.find((license) => license.name === standardLicenseName)
    if (!licenseConfig) {
        throw new ServiceError('SERVER ERROR', `Unknown standard license: ${standardLicenseName}`)
    }

    return licenseConfig
}
