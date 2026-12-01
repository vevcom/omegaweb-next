import { interestGroupContract } from '@/services/groups/interestGroups/contract'
import {
    updateSpecialCmsParagraphContentGeneralInfoAction,
} from '@/services/groups/interestGroups/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const interestGroupCapabilities = defineCapabilities(interestGroupContract, {
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphContentGeneralInfoAction },
})
