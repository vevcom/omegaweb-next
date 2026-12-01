import { careersTeamPersonAuth } from './auth'
import { careersTeamPersonDataFieldSchemas, careersTeamPersonParamsFieldSchemas } from './schemas'
import { editCareersTeam } from '@/services/careers/team/auth'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { defineContract } from '@/services/serviceContract'

const person = careersTeamPersonDataFieldSchemas.pick({
    name: true,
    title: true,
    email: true,
})

const personId = careersTeamPersonParamsFieldSchemas.pick({
    personId: true,
})

export const careersTeamPersonContract = defineContract('careersTeamPersons', {
    create: {
        params: careersTeamPersonParamsFieldSchemas.pick({
            departmentId: true,
        }),
        data: person.partial({ email: true }),
        authorizer: editCareersTeam,
    },
    update: {
        params: personId,
        data: person.partial(),
        authorizer: editCareersTeam,
    },
    move: {
        params: personId,
        data: careersTeamPersonDataFieldSchemas.pick({
            direction: true,
        }),
        authorizer: editCareersTeam,
    },
    destroy: {
        params: personId,
        authorizer: editCareersTeam,
    },
    updateImage: {
        params: personId,
        data: careersTeamPersonDataFieldSchemas.pick({
            imageFile: true,
        }),
        authorizer: editCareersTeam,
    },
    imageCollection: specialCollectionContract.implement({ authorizers: careersTeamPersonAuth.imageCollection }),
})
