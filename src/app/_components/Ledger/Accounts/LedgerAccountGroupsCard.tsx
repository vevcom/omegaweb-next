import LedgerAccountGroupList, { ledgerAccountGroupsHeader } from './LedgerAccountGroupList'
import AddGroupToLedgerAccount from './AddGroupToLedgerAccount'
import SimpleTable from '@/components/Table/SimpleTable'
import Card from '@/components/UI/Card'
import { componentWithSkeleton } from '@/app/componentWithSkeleton'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type { ExpandedGroup } from '@/services/groups/types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Known = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    groupIds: number[],
    allowed: AllowedCapabilities<'changeGroups'>,
}

type Read = {
    allGroups: ExpandedGroup[],
}

/**
 * While it loads, the card has a row for each of the account's groups, whose names are what is read. The
 * last block is the field of the form that adds a group, with the room a form keeps over and under it.
 */
export const LedgerAccountGroupsCard = componentWithSkeleton<Known, Read>(
    ({ ledgerAccountId, ownership, groupIds, allowed, loaded, Skeleton, allGroups }) => (
        <Card className="text-base-content">
            <h2 className="text-base-content">Grupper</h2>
            {loaded ? (
                <LedgerAccountGroupList
                    ledgerAccountId={ledgerAccountId}
                    ownership={ownership}
                    groups={allGroups.filter(group => groupIds.includes(group.id))}
                    canRemove={allowed.changeGroups.authorized}
                />
            ) : <>
                {groupIds.length > 0 && <SimpleTable
                    header={ledgerAccountGroupsHeader(allowed.changeGroups.authorized)}
                    body={groupIds.map(groupId => [
                        <Skeleton key={groupId} className="h-8 w-40" />,
                        ...(allowed.changeGroups.authorized ? [''] : []),
                    ])}
                />}
                {groupIds.length === 0 && <Skeleton className="h-lh w-72 text-s" />}
            </>}
            {allowed.changeGroups.authorized && (loaded ? (
                <AddGroupToLedgerAccount
                    ledgerAccountId={ledgerAccountId}
                    ownership={ownership}
                    availableGroups={allGroups.filter(group => !groupIds.includes(group.id))}
                />
            ) : <Skeleton className="mt-4 mb-[calc(1.15em+3px)] h-[calc(1.25em+2.25rem)] w-80 text-m" />)}
        </Card>
    )
)
