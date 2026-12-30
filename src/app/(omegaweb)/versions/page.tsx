import Version from './Version'
import VersionList from './VersionList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { VersionPaging } from '@/contexts/paging/VersionPaging'
import { Paging } from '@/components/Paging/Paging'
import { versionsServerCapabilities } from '@/capabilities/versions/serverCapabilities'
import { versionRoutes } from '@/app/(omegaweb)/versions/routes'
import { serverPage } from '@/app/ServerPage'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: versionRoutes.page,
    operation: () => versionsServerCapabilities.readPage({
        params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
    }),
    metadata: () => ({ title: 'Versjoner' }),
    render: ({ data: versions }) => (
        <PageWrapper>
            {versions.length === 0 ? <p>Det er ingen versjoner å vise.</p> : (
                <Paging.Provider
                    paging={VersionPaging}
                    startPage={{ pageSize, page: 1 }}
                    details={undefined}
                    serverRenderedData={versions}
                >
                    <VersionList
                        serverRendered={versions.map(version => <Version key={version.version} version={version} />)}
                    />
                </Paging.Provider>
            )}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
