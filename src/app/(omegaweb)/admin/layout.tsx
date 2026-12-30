import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import MenuPanes from '@/components/MenuPanes/MenuPanes'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { appHref } from '@/lib/sites/href'
import { serverLayout } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

export default serverLayout({
    operation: ({ session }: LayoutOperationArgs) => adminNavDef.visible(session),
    render: ({ data: navigation, children }) => (
        <>
            <PageTitleSetter title={'Administrasjon'} />
            <MenuPanes groups={navigation} root={appHref('/admin')}>
                {children}
            </MenuPanes>
        </>
    ),
})
