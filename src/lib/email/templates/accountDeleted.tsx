import '@ow-server-only'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { Html } from '@react-email/components'
import type { UserBasic } from '@/services/users/types'

export function AccountDeletedTemplate({ user }: { user: UserBasic }) {
    return (
        <Html>
            <p>Hei {user.firstname},</p>

            <p>
                Du ba om at brukeren din ({user.username}) hos {DomainContext.mailDomainOf(Site.root)} ble slettet. Nå er
                det gjort. Betalingene dine blir stående i regnskapet, uten navnet ditt.
            </p>

            <p>
                Med vennlig hilsen<br/>
                VevCom
            </p>
        </Html>
    )
}
