'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { appHref } from '@/lib/sites/href'
import type { UserNavPath } from '@/app/(omegaweb)/users/[username]/userNavDef'

export const {
    Submitter: UpdateUserSubmitter,
    Field: UpdateUserField,
    Allowed: UpdateUserAllowed,
} = Form.Submitter({
    capability: userCapabilities.update,
    // The user's pages live under the username, so a new one moves them.
    navigateOnSuccess: (saved, path: UserNavPath, user) => appHref(`/users/${user.username}/${path}`),
})

export const {
    Submitter: UpdateUserProfileSubmitter,
    Field: UpdateUserProfileField,
    Allowed: UpdateUserProfileAllowed,
} = Form.Submitter({ capability: userCapabilities.updateProfile })
