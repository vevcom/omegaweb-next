import { socialIconsDataFieldSchemas, socialIconsParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/** The social icons of an owner, which finds the row itself, so no entry takes an id. */
export const socialIconsContract = defineSubContract('socialIcons', {
    read: {},
    update: {
        data: socialIconsDataFieldSchemas.partial(),
    },
})

export const socialIconsInternalContract = defineSubContract('socialIconsInternal', {
    readSpecial: {
        params: socialIconsParamsFieldSchemas.pick({ special: true }),
    },
})
