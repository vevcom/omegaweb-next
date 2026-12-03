'use client'
import { omegaAuthLinks } from '@/app/(omegaweb)/(auth)/links'
import { Form } from '@/components/Form/Declared/Form'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { appHref } from '@/lib/sites/href'

export const { Submitter: ArchiveUserSubmitter, Allowed: ArchiveUserAllowed } = Form.Submitter({
    capability: userCapabilities.archive,
    // Archiving your own account ends your session, so it leads to the logout page.
    navigateOnSuccess: (saved, { ownAccount }: { ownAccount: boolean }) => (
        ownAccount ? omegaAuthLinks.logout() : appHref('/admin/users/archived')
    ),
})
