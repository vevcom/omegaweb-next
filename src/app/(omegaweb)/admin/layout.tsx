import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import MenuPanes from '@/components/MenuPanes/MenuPanes'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { serverLayout } from '@/app/ServerPage'

export default serverLayout({
    route: adminRoutes.frontpage,
    operation: ({ session }) => adminNavDef.visible(session),
    render: ({ data: navigation, children }) => (
        <>
            <PageTitleSetter title={'Administrasjon'} />
            <MenuPanes groups={navigation} root={adminRoutes.frontpage.href}>
                {children}
            </MenuPanes>
        </>
    ),
})
