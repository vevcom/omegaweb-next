import LedgerAccountGroupList from './LedgerAccountGroupList'
import AddGroupToLedgerAccount from './AddGroupToLedgerAccount'
import Card from '@/components/UI/Card'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { flattenExpandedGroups } from '@/services/groups/flattenExpandedGroups'
import { withPageSession } from '@/app/ServerPage'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    groupIds: number[],
    allowed: AllowedCapabilities<'changeGroups'>,
}

export default async function LedgerAccountGroupsCard({ ledgerAccountId, ownership, groupIds, allowed }: Props) {
    const allGroups = flattenExpandedGroups(await withPageSession(session => (
        readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
    )))
    const currentGroups = allGroups.filter(group => groupIds.includes(group.id))
    const availableGroups = allGroups.filter(group => !groupIds.includes(group.id))

    return <Card className="text-base-content">
        <h2 className="text-base-content">Grupper</h2>
        <LedgerAccountGroupList
            ledgerAccountId={ledgerAccountId}
            ownership={ownership}
            groups={currentGroups}
        />
        {allowed.changeGroups.authorized &&
            <AddGroupToLedgerAccount
                ledgerAccountId={ledgerAccountId}
                ownership={ownership}
                availableGroups={availableGroups}
            />
        }
    </Card>
}
