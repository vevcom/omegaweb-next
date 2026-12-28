import { RequestDeletionSubmitter, WithdrawDeletionRequestSubmitter } from './AccountDeletionSubmitters'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import DateDisplay from '@/components/Date/Date'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { accountDeletionDays } from '@/services/users/constants'

type PropTypes = {
    userId: number,
    requestedAt: Date | null,
}

/** Asks for the user's own account to be deleted, or takes that back while an administrator has not done it yet. */
export default function AccountDeletionForm({ userId, requestedAt }: PropTypes) {
    const request = Submitter.bind(RequestDeletionSubmitter, { authorizerData: { userId } })
    const withdraw = Submitter.bind(WithdrawDeletionRequestSubmitter, { authorizerData: { userId } })

    if (requestedAt) {
        return (
            <Form.Allowed submitter={withdraw}>
                <UserProfileSettingsCard>
                    <h2>Slett kontoen</h2>
                    <p>
                        Du ba om at kontoen din blir slettet <DateDisplay date={requestedAt} includeTime={false} />. En
                        administrator gjør det innen {accountDeletionDays} dager fra da, og du får en e-post når det er
                        gjort. Du må være meldt av kommende arrangementer først, og et opphold på hytta må være over.
                    </p>
                    <Form.Form
                        submitter={Submitter.bind(withdraw, { params: { id: userId } })}
                        submitText="Behold kontoen likevel"
                        submitColor="neutral"
                        refreshOnSuccess
                    />
                </UserProfileSettingsCard>
            </Form.Allowed>
        )
    }
    return (
        <Form.Allowed submitter={request}>
            <UserProfileSettingsCard>
                <Form.Form
                    submitter={Submitter.bind(request, { params: { id: userId } })}
                    title="Slett kontoen"
                    submitText="Be om at kontoen min blir slettet"
                    submitColor="error"
                    refreshOnSuccess
                    confirmation={{
                        confirm: true,
                        text: 'Er du sikker på at du vil ha kontoen din slettet? '
                            + 'Når det er gjort, kan den ikke hentes tilbake.',
                    }}
                />
            </UserProfileSettingsCard>
        </Form.Allowed>
    )
}
