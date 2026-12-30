import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import {
    committeeParticipationServerCapabilities,
} from '@/capabilities/applications/committeeParticipation/serverCapabilities'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { serverPage } from '@/app/ServerPage'
import ProfilePicture from '@/components/User/ProfilePicture'
import SiteLink from '@/components/SiteLink/SiteLink'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { userLib } from '@/services/users/lib'

const { page, generateMetadata } = serverPage({
    route: committeeRoutes.committee.applicationPeriods.participation,
    operation: async ({ params: { shortName, participationId } }) => {
        const committee = await getCommittee(shortName)
        return committeeParticipationServerCapabilities.read({ params: { committeeId: committee.id, participationId } })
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
                            <SiteLink className="text-black" to={userRoutes.user(application.user)}>
                                <h3>{userLib.fullName(application.user)}</h3>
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
