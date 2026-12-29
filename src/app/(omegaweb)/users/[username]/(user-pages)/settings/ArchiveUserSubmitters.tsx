'use client'
import { texts } from './texts'
import PickedText from '@/components/UI/PickedText'
import { omegaAuthLinks } from '@/app/(omegaweb)/(auth)/links'
import { Form } from '@/components/Form/Form'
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
    <p><PickedText>{texts.whatArchivingMeans}</PickedText></p>
</Form.Text>)
