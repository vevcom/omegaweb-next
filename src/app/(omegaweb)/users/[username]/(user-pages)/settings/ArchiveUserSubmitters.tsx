'use client'
import { omegaAuthLinks } from '@/app/(omegaweb)/(auth)/links'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { appHref } from '@/lib/sites/href'

export const ArchiveUserSubmitter = Submitter.fromCapability({
    capability: userCapabilities.archive,
    // Archiving your own account ends your session, so it leads to the logout page.
    navigateOnSuccess: (saved, { ownAccount }: { ownAccount: boolean }) => (
        ownAccount ? omegaAuthLinks.logout() : appHref('/admin/users/archived')
    ),
}, () => <Form.Text>
    <p>
        En arkivert bruker kan ikke logge inn, får ingen e-post eller varsler, og vises ikke i
        brukerlister. Dataene beholdes, og en administrator kan åpne kontoen igjen.
    </p>
</Form.Text>)
