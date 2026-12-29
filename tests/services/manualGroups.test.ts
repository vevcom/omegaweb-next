import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { expectNotFound } from 'tests/expectNotFound'
import { expect, test } from '@jest/globals'

test('a manual group is read with whether it is pensioned', async () => {
    const { id, groupId } = await manualGroupOperations.create.internalCall({
        data: { name: 'Pensjonistene', shortName: 'pensjonistene' },
    })
    await manualGroupOperations.pension.internalCall({ params: { groupId }, data: { pensioned: true } })

    const pensioned = { id, name: 'Pensjonistene', group: { pensioned: true } }
    expect(await manualGroupOperations.read.internalCall({ params: { id } })).toMatchObject(pensioned)
    expect(await manualGroupOperations.readMany.internalCall({})).toMatchObject([pensioned])
})

test('a manual group that does not exist is not found', async () => {
    const params = { id: 0 }
    await expectNotFound(
        () => manualGroupOperations.read.internalCall({ params }),
        () => manualGroupOperations.update.internalCall({ params, data: { name: 'Ingen' } }),
        () => manualGroupOperations.destroy.internalCall({ params }),
    )
})
