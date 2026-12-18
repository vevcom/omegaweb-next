import { companyAuth } from './auth'
import { companyParamsFieldSchemas } from './schemas'
import { categorySearchContract } from '@/services/search/contract'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'

const id = companyParamsFieldSchemas.pick({ id: true })

export const companyContract = defineContract('companies', {
    readSponsors: {
        authorizer: Require.nothing(),
    },
    read: {
        params: id,
        authorizer: Require.permission('COMPANY_USE').or().companyMember(),
    },
    readPage: {
        params: readPageInputSchemaObject(
            id,
            companyParamsFieldSchemas.pick({
                name: true,
            }),
        ),
        authorizer: Require.permission('COMPANY_USE'),
    },
    search: categorySearchContract.search.implement({ authorizer: Require.permission('COMPANY_USE') }),
    imageCollection: specialCollectionContract.implement({ authorizers: companyAuth.imageCollection }),
})
