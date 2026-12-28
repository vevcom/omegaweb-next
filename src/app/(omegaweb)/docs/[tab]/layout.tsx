import DocsTree from './DocsTree'
import { serverLayout, withFallback } from '@/app/ServerPage'
import { docsServerCapabilities } from '@/capabilities/docs/serverCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import SlideInMenu from '@/components/SlideInMenu/SlideInMenu'
import { appHref } from '@/lib/sites/href'
import { docsTabs, docsTabTitles } from '@/services/docs/constants'
import { docsHref } from '@/services/docs/docsHref'
import type { LayoutOperationArgs } from '@/app/ServerPage'

/**
 * The tabs and the tree around a page. They stay as they are when the reader goes to another page of the tab. Without a
 * tree the tabs are still there, and the page shows the error, since it needs the tree too.
 */
export default serverLayout({
    operation: async ({ params: { tab } }: LayoutOperationArgs<{ tab: string }>) => ({
        currentTab: tab,
        reading: await withFallback(docsServerCapabilities.readTree({ params: { tab } }), null, ['SERVER ERROR']),
    }),
    render: ({ data: { currentTab, reading }, children }) => (
        <div className="grow min-h-0 min-w-0 flex flex-col gap-2">
            {/* React moves it to the head. Next's metadata has no field for this rel. */}
            <link rel="describedby" type="text/plain" href={appHref('/docs/llms.txt')} />
            <nav aria-label="Dokumentasjon" className="flex gap-1 p-2 rounded-round bg-base-100">
                {docsTabs.map(tab => (
                    <SiteLink
                        key={tab}
                        href={docsHref([tab])}
                        aria-current={tab === currentTab ? 'true' : undefined}
                        className={`
                            px-4 py-2 rounded-inner no-underline
                            ${tab === currentTab ? 'bg-primary text-primary-content font-bold' : `
                                text-base-content
                                hover:bg-base-300
                            `}
                        `}
                    >
                        {docsTabTitles[tab]}
                    </SiteLink>
                ))}
            </nav>
            <div className="
                grow min-h-0 flex
                mobile:gap-2
            ">
                {reading && (
                    <div className="
                        mobile:w-[280px] mobile:shrink-0 mobile:min-h-0 mobile:p-2 mobile:overflow-y-auto
                        mobile:bg-base-100 mobile:rounded-round
                    ">
                        <SlideInMenu
                            openLabel="Åpne innholdsmenyen"
                            closeLabel="Lukk innholdsmenyen"
                            openOnArrival={false}
                        >
                            <nav aria-label="Innhold" className="p-2">
                                {!reading.whole && (
                                    <p className="mb-2 text-s">Deler av dokumentasjonen kan ikke leses akkurat nå.</p>
                                )}
                                <DocsTree nodes={reading.tree.children} />
                            </nav>
                        </SlideInMenu>
                    </div>
                )}
                <div className="grow min-w-0 flex rounded-round overflow-hidden">
                    {children}
                </div>
            </div>
        </div>
    ),
})
