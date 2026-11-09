import AdminPanes from './AdminPanes'
import { adminNavDef } from '@/app/(omegaweb)/admin/adminNavDef'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { serverLayout } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

export default serverLayout({
    operation: ({ session }: LayoutOperationArgs) => adminNavDef.visible(session),
    render: ({ data: navigation, children }) => (
        <>
            <PageTitleSetter title={'Administrasjon'} />
            <AdminPanes navigation={navigation}>
                {children}
            </AdminPanes>
        </>
    ),
})
