import { page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const companyForgotPasswordRoutes = routes({ site: 'CAREERS', mount: '/company-forgot-password' }, {
    page: page('/'),
})
