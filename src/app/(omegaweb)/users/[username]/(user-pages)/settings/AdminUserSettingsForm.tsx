import { UpdateUserField, UpdateUserSubmitter } from './userSettingsSubmitters'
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
        <UpdateUserSubmitter
            params={{ id: user.id }}
            title="Brukerinnstillinger (admin)"
            submitText="Lagre"
            refreshOnSuccess
            navigateWith="settings"
            defaultValues={{ firstname: user.firstname, lastname: user.lastname, username: user.username }}
        >
            <UpdateUserField kind="string" label="Fornavn" name="firstname" />
            <UpdateUserField kind="string" label="Etternavn" name="lastname" />
            <UpdateUserField kind="string" label="Brukernavn" name="username" />
        </UpdateUserSubmitter>
    )
}
