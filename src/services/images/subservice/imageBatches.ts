import { maxImageBatchSizeBytes, maxImageCountInOneBatch } from './constants'

/**
 * The files in batches, in their order, each sent in one upload request: at most `maxImageCountInOneBatch` files and
 * `maxImageBatchSizeBytes` in all, and a file too large to share a batch alone.
 */
export function imageBatches(files: File[]): File[][] {
    return files.reduce<File[][]>((batches, file) => {
        const last = batches.at(-1)
        const size = last?.reduce((total, batched) => total + batched.size, 0) ?? 0
        if (!last || last.length >= maxImageCountInOneBatch || size + file.size > maxImageBatchSizeBytes) {
            return [...batches, [file]]
        }
        return [...batches.slice(0, -1), [...last, file]]
    }, [])
}
