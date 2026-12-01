import { adminOrCompanyAdmin } from '@/services/careers/companies/auth'

export const adminOrCompanyAdminOrSelf = adminOrCompanyAdmin.or().companyUserId()
