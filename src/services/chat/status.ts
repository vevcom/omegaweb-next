import '@ow-server-only'
import { chatIsManaged, chatServer } from '@/lib/chatSync/constants'
import { checksOf, defineStatus, urlAnswers } from '@vevcom/status'

export const chatStatus = defineStatus({ name: 'chat', title: 'Chat' }, checksOf({
    homeserver: urlAnswers({ isUsed: chatIsManaged, base: chatServer.homeserverUrl, path: '/_matrix/client/versions' }),
    signIn: urlAnswers({ isUsed: chatIsManaged, base: chatServer.masUrl }),
}))
