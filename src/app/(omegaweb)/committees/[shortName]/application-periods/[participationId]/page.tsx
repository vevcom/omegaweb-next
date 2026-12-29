import {
    committeeParticipationServerCapabilities,
} from '@/capabilities/applications/committeeParticipation/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import ProfilePicture from '@/components/User/ProfilePicture'
import SiteLink from '@/components/SiteLink/SiteLink'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string, participationId: string }>) => {
        const participationId = parseInt(params.participationId, 10)
        return committeeParticipationServerCapabilities.read({ params: { participationId } })
    },
    metadata: ({ committeeName }) => ({ title: `Søknader til ${committeeName}` }),
    render: ({ data: { periodName, applications } }) => {
        const sortedApplications = [...applications].sort(
            (applicationOne, applicationTwo) => applicationOne.priority - applicationTwo.priority
        )

        return (
            <div>
                <h2>{periodName}</h2>
                {applications.length === 0 && 'Fant ingen søknader'}
                {sortedApplications.map((application, index) => (
                    <div className="mt-[1em] flex flex-col border-2 border-[hsla(0,0%,70%,0.507)] round" key={index}>
                        <div className="
                            flex items-center
                            [&_*]:inline-block [&_*]:mx-[0.1em]
                        ">
                            <h3>{application.priority}.</h3>
                            <ProfilePicture
                                width={50}
                                profileImage={application.user.image}
                            />
                            <SiteLink className="text-base-content" href={omegaLinks.user(application.user)}>
                                <h3>{application.user.firstname} {application.user.lastname}</h3>
                            </SiteLink>
                        </div>
                        <div>
                            <p>{application.text}</p>
                        </div>
                    </div >
                ))
                }
            </div >
        )
    },
})

export default page
export { generateMetadata }
