import ConnectStudentCardForm from './ConnectStudentCardForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { studentCardRoutes } from '@/app/(omegaweb)/connect-student-card/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: studentCardRoutes.connect,
    operation: async ({ params, session }) => ({
        studentCard: params.newCard,
        currentStudentCard: session.user
            ? (await userServerCapabilities.read({ params: { id: session.user.id } })).studentCard
            : null,
    }),
    metadata: () => ({ title: 'Registrer studentkort' }),
    render: ({ data: { studentCard, currentStudentCard }, session }) => {
        if (!/^\d+$/.test(studentCard)) {
            return <p>Kortet er ikke gyldig. Det må være et heltall.</p>
        }

        return <PageWrapper
        >
            <p>Trykk på knappen under for å registrere kortet ditt: <b>{studentCard}</b></p>

            {session.user && (
                <ConnectStudentCardForm
                    studentCard={studentCard}
                    currentStudentCard={currentStudentCard}
                    userId={session.user.id}
                />
            )}
        </PageWrapper>
    },
})

export default page
export { generateMetadata }
