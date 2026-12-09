import { Require } from '@/auth/authorizer/Require'

/** Those who run the companies, or an admin of the company itself. Needs `{ companyId }`. */
export const adminOrCompanyAdmin = Require.permission('COMPANY_ADMIN').or().companyAdmin()

/** Kept here, since cms images read who administrates the collection when one of its images is linked. */
export const companyAuth = {
    imageCollection: {
        readCollection: Require.permission('COMPANY_ADMIN'),
        readPageOfImagesInCollection: Require.permission('COMPANY_ADMIN'),
    },
} as const
