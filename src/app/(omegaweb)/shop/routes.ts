import { by } from '@/lib/routes/by'
import { dynamicPage, page } from '@/lib/routes/page'
import { routes } from '@/lib/routes/routes'
import type { Product, Shop } from '@/prisma-generated-pn-types'

export const shopRoutes = routes({ site: 'OMEGAWEB', mount: '/shop' }, {
    list: page('/'),
    shop: dynamicPage('[shop]', by<Shop>().id('id')),
    products: page('products', { product: dynamicPage('[productId]', by<Product>().id('id')) }),
})
