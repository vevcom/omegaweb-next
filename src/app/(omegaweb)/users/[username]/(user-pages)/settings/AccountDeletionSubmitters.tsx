'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { accountDeletionDays } from '@/services/users/constants'

export const RequestDeletionSubmitter = Submitter.fromCapability({
    capability: userCapabilities.requestDeletion,
}, () => <Form.Text>
    <p>
        Du kan be om at kontoen din blir slettet for godt. En administrator gjør det for hånd,
        innen {accountDeletionDays} dager, og du får en e-post når det er gjort. Til da kan du bruke kontoen og trekke
        ønsket tilbake.
    </p>
    <p>
        E-posten i Omega-postkassen din slettes også, så ta vare på det du trenger. Bruk opp pengene du har på kontoen, og
        meld deg av kommende arrangementer først. Har du reservert hytta, må oppholdet være over. Betalingene dine blir
        stående i regnskapet, uten navnet ditt.
    </p>
</Form.Text>)

export const WithdrawDeletionRequestSubmitter = Submitter.fromCapability({
    capability: userCapabilities.withdrawDeletionRequest,
}, () => null)
