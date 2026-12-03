import ConnectStudentCardForm from './ConnectStudentCardForm'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { userOperations } from '@/services/users/operations'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ newCard: string }>) => ({
        studentCard: params.newCard,
        currentStudentCard: session.user
            ? (await userOperations.read({ params: { id: session.user.id } })).studentCard
            : null,
    }),
    capabilities: (data, session) => ({
        connectStudentCard: {
            capability: userCapabilities.connectStudentCard,
            authorizerData: session.user ? { userId: session.user.id } : null,
        },
    }),
    metadata: () => ({ title: 'Registrer studentkort' }),
    render: ({ data: { studentCard, currentStudentCard }, allowed, session }) => {
        if (!/^\d+$/.test(studentCard)) {
            return <p>Kortet er ikke gyldig. Det må være et heltall.</p>
        }

        return <PageWrapper
        >
            <p>Trykk på knappen under for å registrere kortet ditt: <b>{studentCard}</b></p>

            {allowed.connectStudentCard.authorized && session.user && (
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
