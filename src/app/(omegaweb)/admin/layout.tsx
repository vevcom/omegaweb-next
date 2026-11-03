import AdminPanes from './AdminPanes'
import { visibleAdminNav } from '@/app/(omegaweb)/admin/adminNavDef'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { serverLayout } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

export default serverLayout({
    // Only what the sidebar renders crosses into it - the authorizers stay on the server.
    operation: ({ session }: LayoutOperationArgs) => visibleAdminNav(session).map(group => ({
        header: group.header,
        links: group.links.map(({ title, path }) => ({ title, path })),
    })),
    render: ({ data: navigation, children }) => (
        <>
            <PageTitleSetter title={'Administrasjon'} />
            <AdminPanes navigation={navigation}>
                {children}
            </AdminPanes>
        </>
    ),
})
