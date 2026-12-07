'use client'
import { aliasMailAddressSubmitters } from './aliasMailAddressSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { VisibilityMatrix } from '@/services/visibility/types'

/** The forms of an alias's address, bound in the shape of before, which the mail address keeps until it is moved. */
export function boundAliasMailAddressSubmitters(aliasId: number, owners: VisibilityMatrix) {
    const bound = Form.boundSubmitters(aliasMailAddressSubmitters, {
        implementationParams: { id: aliasId },
        authorizerData: { update: { visibility: owners }, updateForwarding: { visibility: owners } },
    })
    return { update: Form.under(bound, 'update'), updateForwarding: Form.under(bound, 'updateForwarding') }
}
