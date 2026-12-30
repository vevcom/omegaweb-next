import '@ow-server-only'
import { Smorekopp } from './error'
import { canonicalJson } from '@/lib/retryKey/retryKeys'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import { z } from 'zod'
import { createHash } from 'crypto'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { JsonValue } from '@/prisma/types'
import type { SessionMaybeUser } from '@/auth/session/Session'

/**
 * How an operation's acts are guarded: by the name of its entry, which scopes the keys, and by the schema of what it
 * gives, which what is kept is read back with.
 */
export type RetryGuard<Result> = {
    name: string,
    result: z.ZodType<Result, z.ZodTypeDef, unknown>,
}

export const retryGuardKeptMs = 24 * 60 * 60 * 1000

/** The browser's is a UUID. */
const retryKeySchema = z.string().min(16).max(255)

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() => z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
]))

/** What JSON keeps as it is given, and so reads back the same. */
const storableResultSchema = z.record(jsonValueSchema)

type Act = { operation: string, caller: string, key: string, input: string }

/**
 * The act a call asks for, or none when it carries no key, or comes from a session that is no
 * one's, whose acts have no caller to be kept apart by.
 */
export function actOf(
    operation: string,
    session: SessionMaybeUser,
    retryKey: unknown,
    input: { params?: unknown, data?: unknown, implementationParams?: unknown },
): Act | undefined {
    if (retryKey === undefined) return undefined
    const caller = callerOf(session)
    if (caller === undefined) return undefined
    const key = retryKeySchema.safeParse(retryKey)
    if (!key.success) throw new Smorekopp('BAD PARAMETERS', 'Nøkkelen forespørselen ble sendt med, er ugyldig.')
    const hashed = createHash('sha256').update(canonicalJson(input)).digest('hex')
    return { operation, caller, key: key.data, input: hashed }
}

/**
 * Runs the act once. The key is claimed first, in the operation's transaction, and a second claim of it waits there
 * until the first commits or rolls back. A key whose act committed is answered with what it gave, and one whose act
 * failed is free again, since its claim rolled back. Every answer is what was kept, read back with the schema, so
 * the first try gives what a retry will, and what could not be read back fails the first try.
 */
export async function runOnce<Result>(
    tx: Prisma.TransactionClient,
    act: Act,
    resultSchema: z.ZodType<Result, z.ZodTypeDef, unknown>,
    run: () => Promise<unknown>,
): Promise<Result> {
    const { operation } = act
    const { RetryGuard } = prisma8Of(tx).orm.public
    const claimed = await RetryGuard.select('id').createAll([act], { onConflict: 'skip' }).first()
    if (!claimed) return replayed(tx, act, resultSchema)
    const given = resultSchema.safeParse(await run())
    const storable = given.success ? storableResultSchema.safeParse(given.data) : given
    if (!storable.success) {
        throw new Smorekopp('SERVER ERROR', `${operation} gave what cannot be kept against a retry.`)
    }
    const { result } = await orNotFound(
        RetryGuard.whereUnique({ id: claimed.id }).select('result').updateFirst({ result: storable.data })
    )
    return readBack(operation, resultSchema, result)
}

export async function forgetOldActs() {
    await prisma8Of(prisma).orm.public.RetryGuard
        .where(({ createdAt }) => createdAt.lt(new Date(Date.now() - retryGuardKeptMs)))
        .deleteAndCount()
}

export function callerOf(session: SessionMaybeUser) {
    if (session.apiKeyId !== undefined) return `apiKey:${session.apiKeyId}`
    if (session.user) return `user:${session.user.id}`
    if (session.companyUser) return `companyUser:${session.companyUser.id}`
    return undefined
}

async function replayed<Result>(
    tx: Prisma.TransactionClient,
    { operation, caller, key, input }: Act,
    resultSchema: z.ZodType<Result, z.ZodTypeDef, unknown>,
) {
    const first = await prisma8Of(tx).orm.public.RetryGuard
        .where({ operation, caller, key })
        .select('input', 'result')
        .firstOrThrow()
    if (first.input !== input) {
        throw new Smorekopp('DUPLICATE', 'Denne forespørselen er alt sendt, med andre verdier.')
    }
    return readBack(operation, resultSchema, first.result)
}

function readBack<Result>(operation: string, resultSchema: z.ZodType<Result, z.ZodTypeDef, unknown>, kept: unknown) {
    const read = resultSchema.safeParse(kept)
    if (!read.success) throw new Smorekopp('SERVER ERROR', `${operation} kept what does not read back as it gave.`)
    return read.data
}
