'use client'
import { omegaAuthRoutes } from '@/app/(omegaweb)/(auth)/routes'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'

export const ArchiveUserSubmitter = Submitter.fromCapability({
    capability: userCapabilities.archive,
    // Archiving your own account ends your session, so it leads to the logout page.
    navigateOnSuccess: (saved, { ownAccount }: { ownAccount: boolean }) => (
        ownAccount ? omegaAuthRoutes.logout.href : adminRoutes.users.archived.href
    ),
}, () => <Form.Text>
    <p>
        En arkivert bruker kan ikke logge inn, får ingen e-post eller varsler, og vises ikke i
        brukerlister. Dataene beholdes, og en administrator kan åpne kontoen igjen.
    </p>
</Form.Text>)
