'use server'
import { makeAction } from '@/services/serverAction'
import { vevenMailAddressOperations } from '@/services/users/vevenMailAddress'

export const updateVevenMailAddressAction = makeAction(vevenMailAddressOperations.update)
export const updateVevenMailAddressForwardingAction = makeAction(vevenMailAddressOperations.updateForwarding)
