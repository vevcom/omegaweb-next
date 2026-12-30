import { by } from '@/lib/routes/by'
import { dynamicPage } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'

export const studentCardRoutes = routes({ site: 'OMEGAWEB', mount: '/connect-student-card' }, {
    connect: dynamicPage('[newCard]', by<{ newCard: string }>().name('newCard')),
})
