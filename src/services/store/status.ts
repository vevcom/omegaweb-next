import '@ow-server-only'
import { storeBackends } from './locations'
import { checksOf, defineStatus } from '@vevcom/status'
import type { StoreBackend } from './backends/types'
import type { StatusCheck } from '@vevcom/status'

export const storeStatus = defineStatus({ name: 'store', title: 'Filer' }, checksOf({
    volume: backendUsable(storeBackends.VOLUME),
    bucket: backendUsable(storeBackends.S3),
}))

function backendUsable(backend: StoreBackend | null): StatusCheck {
    return {
        isUsed: backend !== null,
        check: ({ signal }) => backend?.assertUsable(signal),
    }
}
