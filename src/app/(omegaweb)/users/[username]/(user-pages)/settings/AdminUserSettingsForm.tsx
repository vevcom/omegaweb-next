import { UpdateUserSubmitter } from './UserSettingsSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { UserBasic } from '@/services/users/types'

type PropTypes = {
    user: UserBasic,
}

/**
 * What only a user administrator may change about a user: the name, and the username the user is
 * known by across the site.
 */
export default function AdminUserSettingsForm({ user }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateUserSubmitter, { params: { id: user.id } })}
            title="Brukerinnstillinger (admin)"
            submitText="Lagre"
            refreshOnSuccess
            navigateWith="settings"
            defaultValues={{ firstname: user.firstname, lastname: user.lastname, username: user.username }}
        />
    )
}
