'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Forms of an operation guarded against retries and of one that is not, whose acts the server counts.

/** The acts the server has done, each by what it was given. */
export const server: { acts: string[] } = { acts: [] }

const name = z.object({ name: z.string() })

const contract = defineContract('retryKeyTest', {
    create: {
        data: name,
        authorizer: Require.nothing(),
        retryGuard: true,
        result: z.object({ name: z.string(), act: z.number() }),
    },
    plain: { data: name, authorizer: Require.nothing() },
    upload: {
        data: z.object({ names: z.array(z.string()), credit: z.string() }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: z.object({ acts: z.number() }),
    },
    uploadFiles: {
        data: z.object({ files: z.array(z.instanceof(File)) }),
        authorizer: Require.nothing(),
        retryGuard: true,
        result: z.object({ acts: z.number() }),
    },
})

export const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data }) => ({ name: data.name, act: server.acts.push(data.name) }),
    })),
    plain: makeAction(defineOperation(contract.plain, {
        read: false,
        operation: ({ data }) => void server.acts.push(data.name),
    })),
    upload: makeAction(defineOperation(contract.upload, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data }) => ({ acts: server.acts.push(data.names.join(' ')) }),
    })),
    uploadFiles: makeAction(defineOperation(contract.uploadFiles, {
        read: false,
        transaction: 'RUNS_IN',
        operation: ({ data }) => ({ acts: server.acts.push(data.files.map(file => file.name).join(' ')) }),
    })),
})

export const CreateSubmitter = Submitter.fromCapability({ capability: capabilities.create }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

export const PlainSubmitter = Submitter.fromCapability({ capability: capabilities.plain }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

/** Sends the names two at a time. */
export const UploadSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    inParts: { name: 'names', partsOf: pairs },
})

/** Sends the files two at a time. */
export const UploadFilesSubmitter = Submitter.fromCapability({
    capability: capabilities.uploadFiles,
    inParts: { name: 'files', partsOf: pairs },
})

function pairs<Item>(list: Item[]) {
    return list.flatMap((_, index) => (index % 2 === 0 ? [list.slice(index, index + 2)] : []))
}
