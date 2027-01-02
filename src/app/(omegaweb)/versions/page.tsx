import Version from './Version'
import VersionList from './VersionList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { VersionPaging } from '@/contexts/paging/VersionPaging'
import { Paging } from '@/components/Paging/Paging'
import { versionsServerCapabilities } from '@/capabilities/versions/serverCapabilities'
import { versionRoutes } from '@/app/(omegaweb)/versions/routes'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { externalHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGithub } from '@fortawesome/free-brands-svg-icons'

const pageSize = 20

const { page, generateMetadata } = serverPage({
    route: versionRoutes.page,
    operation: async () => {
        const [versions, repositoryUrl] = await Promise.all([
            versionsServerCapabilities.readPage({
                params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
            }),
            versionsServerCapabilities.readRepositoryUrl({}),
        ])
        return { versions, repositoryUrl }
    },
    metadata: () => ({ title: 'Versjoner' }),
    render: ({ data: { versions, repositoryUrl } }) => (
        <PageWrapper>
            {repositoryUrl && (
                <p className="mb-6">
                    <SiteLink
                        href={externalHref(repositoryUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2"
                    >
                        <FontAwesomeIcon icon={faGithub} />
                        Kildekoden på GitHub
                    </SiteLink>
                </p>
            )}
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
