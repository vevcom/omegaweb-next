import '@ow-server-only'
import { destroyStoreContent, locationsFrom, storeBackends } from './locations'
import { storeDirectories } from './paths'
import { storeFileOwners, storeUpkeep, type StoreFileOwner } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import logger from '@/lib/logger'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { StoreFileLocation, StoreFilePurpose } from '@/prisma-generated-pn-types'
import type { Awaitable } from '@/lib/awaitable'
import type { FieldsOf } from '@/prisma/types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { Condition } from '@prisma/orm-postgres/orm-client'

const { StoreFile } = prisma8Of(prisma).orm.public

/** What the worker of a purpose goes by, from its implementStore. */
export type StoreUpkeep = {
    purpose: StoreFilePurpose,
    preferredLocation: StoreFileLocation,
    owners: readonly StoreFileOwner[],
    repairLost?: (names: string[]) => Awaitable<void>,
}

type FileOfPurpose = { id: number, name: string, location: StoreFileLocation }

/** The files of a purpose that match, a batch at a time and in the order they were made. */
async function* filesOfPurpose(
    purpose: StoreFilePurpose,
    matches: (file: FieldsOf<'StoreFile'>) => Condition<Contract>,
): AsyncGenerator<FileOfPurpose[]> {
    let lastId = 0
    for (;;) {
        const files = await StoreFile
            .where({ purpose })
            .where(matches)
            .orderBy(({ id }) => id.asc())
            .cursor({ id: lastId })
            .limit(storeUpkeep.batchSize)
            .select('id', 'name', 'location')
            .all()
        if (files.length === 0) return
        lastId = files[files.length - 1].id
        yield files
    }
}

/**
 * Says which files of the purpose a relation outside its owners refers to, such as an image whose
 * original is an ombul's pdf. Nothing but a bug makes one, and nothing can be done about it here
 * short of deleting the row that refers to the file, so it is reported on every run until someone
 * has dealt with it.
 */
export async function reportFilesOfOtherOwners({ purpose, owners }: StoreUpkeep): Promise<void> {
    const others = storeFileOwners.filter(owner => !owners.includes(owner))
    if (others.length === 0) return
    const misused = await filesWithOwners()
        .where({ purpose })
        .where(file => or(...others.map(owner => file[owner].some())))
        .all()
    if (misused.length === 0) return
    const files = misused.map(file => ({
        name: file.name,
        ...Object.fromEntries(others.map(owner => [owner, file[owner]])),
    }))
    logger.error(`${files.length} store file(s) of ${purpose} are referred to through another relation than ${
        owners.join(', ')
    }`, { files })
}

/**
 * Destroys the orphans of the purpose: the files no row refers to. This is the one way a file
 * leaves the store, so whatever stops referring to a file, a deleted row, a replaced file or a
 * write that was rolled back after the upload, has nothing to clean up.
 *
 * The row goes first and only while it is still an orphan, which the foreign keys of its owners
 * also see to, so a file something refers to is never destroyed. Content that could not be
 * destroyed has no row any more, and is left to the worker of the untracked files.
 * @param now The time of the run. Only tests pass it.
 * @returns how many files were destroyed.
 */
export async function destroyOrphans(
    { purpose }: StoreUpkeep,
    progress?: () => void,
    now = Date.now(),
): Promise<number> {
    const createdBefore = new Date(now - storeUpkeep.orphanGraceMs)
    const isOrphan = (file: FieldsOf<'StoreFile'>) => and(
        file.createdAt.lt(createdBefore),
        ...storeFileOwners.map(owner => file[owner].none()),
    )
    let destroyed = 0
    const failures: unknown[] = []

    for await (const files of filesOfPurpose(purpose, isOrphan)) {
        for (const file of files) {
            progress?.()
            const count = await StoreFile.where({ id: file.id }).where(isOrphan).deleteAndCount()
            if (count === 0) continue
            destroyed++
            await destroyStoreContent(`${storeDirectories[purpose]}/${file.name}`).catch((error: unknown) => {
                failures.push(error)
            })
        }
    }

    if (failures.length > 0) {
        logger.error(`Failed to destroy the content of ${failures.length} orphaned file(s) of ${purpose}`, {
            errors: failures,
        })
    }
    if (destroyed > 0) logger.info(`Destroyed ${destroyed} orphaned file(s) of ${purpose}`)
    return destroyed
}

/** A lost file with the id of each row that refers to it, by the relation it does so through. */
type LostFile = { name: string } & Partial<Record<StoreFileOwner, { id: number } | null>>

/**
 * Takes care of the lost files among the given ones: those a row refers to, whose content the
 * caller found in no location. A lost file no row refers to is an orphan like any other. A purpose
 * that can make its files again has said how, with `repairLost`, and is handed their names. For
 * any other purpose the content is gone for good, and the caller reports what this returns.
 */
async function repairOrCollectLost({ repairLost }: StoreUpkeep, files: FileOfPurpose[]): Promise<LostFile[]> {
    if (files.length === 0) return []
    const lost = await filesWithOwners()
        .where(({ id }) => id.in(files.map(file => file.id)))
        .where(file => or(...storeFileOwners.map(owner => file[owner].some())))
        .all()
    if (lost.length > 0) await repairLost?.(lost.map(file => file.name))
    return lost
}

/**
 * Says what became of the lost files of a run. Files that cannot be made again are reported on
 * every run, with the rows that refer to them, until someone has uploaded them again.
 */
function reportLost({ purpose, repairLost }: StoreUpkeep, lost: LostFile[]) {
    if (lost.length === 0) return
    if (repairLost) {
        logger.warn(`${lost.length} store file(s) of ${purpose} were lost, and are being made again`)
        return
    }
    logger.error(`${lost.length} store file(s) of ${purpose} are lost, since their content is in no location`, {
        files: lost,
    })
}

/**
 * Moves the files of the purpose that are not where the purpose wants them: those written to the
 * other location when the preferred one failed, and all of them when the purpose's preference
 * changes. Without the preferred location in use, the one that is counts as preferred.
 *
 * A file is written to its new location, then its row is changed, then the old content is
 * destroyed, so the row is right about a file that is being read all the way through. A row that
 * is wrong about where its content is, which the content being in the new location already shows,
 * is corrected. The run ends at the first write the new location refuses, since it will refuse
 * the rest too, and the next run tries again.
 *
 * A file whose row places it in a location that is not in use, the bucket once it is unset, can
 * be neither read nor moved. Each run says how many there are, until the location is back. A file
 * whose content is in neither location is lost, see repairOrCollectLost.
 * @returns how many files were moved or corrected.
 */
export async function moveFilesToPreferredLocation(upkeep: StoreUpkeep, progress?: () => void): Promise<number> {
    const { purpose, preferredLocation } = upkeep
    const [target] = locationsFrom(preferredLocation)
    let moved = 0
    let corrected = 0
    const unreachable = new Map<StoreFileLocation, number>()
    const lost: LostFile[] = []
    const report = () => {
        reportLost(upkeep, lost)
        if (moved > 0) logger.info(`Moved ${moved} file(s) of ${purpose} to ${target.location}`)
        if (corrected > 0) logger.info(`Found ${corrected} file(s) of ${purpose} in ${target.location} already`)
        unreachable.forEach((count, location) => {
            logger.error(`${count} store file(s) of ${purpose} are recorded in ${location}, which is not in use`)
        })
        return moved + corrected
    }

    for await (const files of filesOfPurpose(purpose, ({ location }) => location.neq(target.location))) {
        const inNoLocation: FileOfPurpose[] = []
        for (const file of files) {
            // Once per file whatever is done with it, since each costs a read of its location.
            progress?.()
            const key = `${storeDirectories[purpose]}/${file.name}`
            const source = storeBackends[file.location]
            const content = source ? await source.read(key) : null
            if (content === null) {
                if (await target.backend.exists(key)) {
                    await StoreFile.where({ id: file.id }).updateAndCount({ location: target.location })
                    corrected++
                } else if (!source) {
                    unreachable.set(file.location, (unreachable.get(file.location) ?? 0) + 1)
                } else {
                    inNoLocation.push(file)
                }
                continue
            }

            try {
                await target.backend.write(key, content)
            } catch (error) {
                logger.warn(`Stopped moving the files of ${purpose} to ${target.location}, which refused ${key}: ${error}`)
                lost.push(...await repairOrCollectLost(upkeep, inNoLocation))
                return report()
            }
            await StoreFile.where({ id: file.id }).updateAndCount({ location: target.location })
            await source?.destroy(key).catch((error: unknown) => {
                logger.error(`Failed to destroy ${key} in ${file.location} after moving it: ${error}`)
            })
            moved++
        }
        lost.push(...await repairOrCollectLost(upkeep, inNoLocation))
    }

    return report()
}

/**
 * Looks for lost files among those that are where the purpose wants them, which the move above
 * never reads. Only the volume is gone through: it is the location that can be lost whole, and
 * looking costs nothing there, where the bucket takes a request per file. A file found in the
 * other location gets its row corrected, and the move takes it from there.
 * @returns how many files were lost.
 */
export async function findLostFilesOnVolume(upkeep: StoreUpkeep, progress?: () => void): Promise<number> {
    const { purpose, preferredLocation } = upkeep
    const [target, ...others] = locationsFrom(preferredLocation)
    if (target.location !== 'VOLUME') return 0
    const lost: LostFile[] = []

    for await (const files of filesOfPurpose(purpose, ({ location }) => location.eq(target.location))) {
        const inNoLocation: FileOfPurpose[] = []
        for (const file of files) {
            progress?.()
            const key = `${storeDirectories[purpose]}/${file.name}`
            if (await target.backend.exists(key)) continue
            const found = await firstLocationWith(key, others)
            if (found) {
                await StoreFile.where({ id: file.id }).updateAndCount({ location: found })
            } else {
                inNoLocation.push(file)
            }
        }
        lost.push(...await repairOrCollectLost(upkeep, inNoLocation))
    }

    reportLost(upkeep, lost)
    return lost.length
}

async function firstLocationWith(key: string, locations: ReturnType<typeof locationsFrom>) {
    for (const { location, backend } of locations) {
        if (await backend.exists(key)) return location
    }
    return null
}

/** The files by name, each with the id of the row that refers to it through each relation, or null. */
function filesWithOwners() {
    return StoreFile
        .select('name')
        .include('ombul', ombul => ombul.select('id'))
        .include('originalOfImage', image => image.select('id'))
        .include('microSizeOf', processed => processed.select('id'))
        .include('tinySizeOf', processed => processed.select('id'))
        .include('smallSizeOf', processed => processed.select('id'))
        .include('mediumSizeOf', processed => processed.select('id'))
        .include('largeSizeOf', processed => processed.select('id'))
        .include('hugeSizeOf', processed => processed.select('id'))
}
