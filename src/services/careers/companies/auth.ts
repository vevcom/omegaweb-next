import { Require } from '@/auth/authorizer/Require'

/** Those who run the companies, or an admin of the company itself. Needs `{ companyId }`. */
export const adminOrCompanyAdmin = Require.permission('COMPANY_ADMIN').or().companyAdmin()

export const companyAuth = {
    create: Require.permission('COMPANY_ADMIN'),
    update: adminOrCompanyAdmin,
    updateName: Require.permission('COMPANY_ADMIN'),
    updateSponsorTier: Require.permission('COMPANY_ADMIN'),
    updateLogo: adminOrCompanyAdmin,
    destroy: Require.permission('COMPANY_ADMIN'),
    // Kept here, since cms images read who administrates the collection when one of its images is linked.
    imageCollection: {
        readCollection: Require.permission('COMPANY_ADMIN'),
        readPageOfImagesInCollection: Require.permission('COMPANY_ADMIN'),
    },
} as const
