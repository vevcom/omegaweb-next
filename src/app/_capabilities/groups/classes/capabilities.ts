import { bumpClassesAction, changeClassOfUserAction } from './actions'
import { classContract } from '@/services/groups/classes/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const classCapabilities = defineCapabilities(classContract, {
    changeClassOfUser: changeClassOfUserAction,
    bumpClasses: bumpClassesAction,
})
