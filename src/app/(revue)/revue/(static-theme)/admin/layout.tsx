import RevueAdminSidebar from './RevueAdminSidebar'
import { revueAdminNavDef } from '@/app/(revue)/revue/(static-theme)/admin/revueAdminNavDef'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { serverLayout } from '@/app/ServerPage'

export default serverLayout({
    route: revueAdminRoutes.frontpage,
    operation: ({ session }) => revueAdminNavDef.visible(session),
    render: ({ data: links, children }) => (
        <div className="
            flex gap-8
            max-mobile:flex-col max-mobile:gap-4
        ">
            <aside className="
                w-[250px] shrink-0 self-start sticky top-24
                max-mobile:static max-mobile:w-full
            ">
                <RevueAdminSidebar links={links} />
            </aside>
            <div className="grow min-w-0">
                {children}
            </div>
        </div>
    ),
})
