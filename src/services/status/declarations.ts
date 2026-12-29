import '@ow-server-only'
import { cacheStatus, databaseStatus, errorsStatus, loadStatus, workersStatus } from './status'
import { chatStatus } from '@/services/chat/status'
import { mailStatus } from '@/services/mail/status'
import { storeStatus } from '@/services/store/status'
import { versionStatus } from '@/services/versions/status'

/** Every status that is declared, in the order they are listed. */
export const declaredStatuses = [
    databaseStatus,
    cacheStatus,
    workersStatus,
    storeStatus,
    mailStatus,
    chatStatus,
    versionStatus,
    loadStatus,
    errorsStatus,
]
