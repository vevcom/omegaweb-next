import { chatUserParamsFieldSchemas } from './schemas'
import { texts } from '@/services/chat/texts'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const ofUser = chatUserParamsFieldSchemas.pick({
    userId: true,
})

export const chatUserContract = defineContract('chatUsers', {
    /** Signing in to the chat is what gives a user their account there, so only they do it. */
    optIn: {
        params: ofUser,
        authorizer: Require.userId({ errorMessage: texts.ownAccountToMake }),
    },
    read: {
        params: ofUser,
        authorizer: Require.userId({ errorMessage: texts.ownAccountToSee }),
    },
    readSpaces: {
        params: ofUser,
        authorizer: Require.userId({ errorMessage: texts.ownSpacesToSee }),
    },
    /** Whoever sees the users may write to the ones on the chat. */
    readDirectMessage: {
        params: ofUser,
        authorizer: Require.permission('USERS_USE'),
    },
})
