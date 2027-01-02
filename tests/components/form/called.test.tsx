import { formPage } from './formPage'
import {
    capabilities,
    clientCapabilities,
    CreateSubmitter,
    received,
    RemoveItemSubmitter,
    RemoveSubmitter,
    RenameItemSubmitter,
    RenameSubmitter,
} from './calledFixtures'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

const params = { id: 7 }
const data = { name: 'Ny' }
const implementationParams = { ownerId: 3 }

const { under, bind } = ClientCapabilities
const items = bind(under(clientCapabilities, 'items'), { implementationParams })
const called = {
    create: under(clientCapabilities, 'create'),
    remove: under(clientCapabilities, 'remove'),
    rename: under(clientCapabilities, 'rename'),
    removeItem: under(items, 'remove'),
    renameItem: under(items, 'rename'),
}

const ofItem = {
    rename: Submitter.setCapability(RenameItemSubmitter, called.renameItem),
    remove: Submitter.setCapability(RemoveItemSubmitter, called.removeItem),
}

const parsed = { name: 'Ny!' }
const toOperation = {
    data: [{ operation: { data: parsed } }],
    params: [{ operation: { params } }],
    both: [{ operation: { params, data: parsed } }],
}
const toOwner = { owner: { params, implementationParams } }

beforeEach(() => {
    received.length = 0
})

describe('what a submit gives the operation', () => {
    const submits: { entry: string, form: ReactNode, given: object[] }[] = [
        {
            entry: 'data',
            form: <Form.Form submitter={CreateSubmitter} defaultValues={data} />,
            given: toOperation.data,
        },
        {
            entry: 'params',
            form: <Form.Form submitter={Submitter.bind(RemoveSubmitter, { params })} />,
            given: toOperation.params,
        },
        {
            entry: 'params and data',
            form: <Form.Form submitter={Submitter.bind(RenameSubmitter, { params })} defaultValues={data} />,
            given: toOperation.both,
        },
        {
            entry: 'implementation params and params',
            form: <Form.Form submitter={Submitter.bind(ofItem.remove, { params })} />,
            given: [toOwner, ...toOperation.params],
        },
        {
            entry: 'implementation params, params and data',
            form: <Form.Form submitter={Submitter.bind(ofItem.rename, { params })} defaultValues={data} />,
            given: [toOwner, ...toOperation.both],
        },
    ]

    test.each(submits)('of an entry that takes $entry', async ({ form, given }) => {
        const page = await formPage(form)
        await page.press('Opprett')
        expect(received).toEqual(given)
        await page.unmount()
    })
})

describe('what the run of useAction gives the operation', () => {
    const runs: { entry: string, run: () => Promise<unknown>, given: object[] }[] = [
        {
            entry: 'data',
            run: () => runOf(() => useAction(called.create))({ data }),
            given: toOperation.data,
        },
        {
            entry: 'params',
            run: () => runOf(() => useAction(called.remove))({ params }),
            given: toOperation.params,
        },
        {
            entry: 'params and data',
            run: () => runOf(() => useAction(called.rename))({ params, data }),
            given: toOperation.both,
        },
        {
            entry: 'implementation params and params',
            run: () => runOf(() => useAction(called.removeItem))({ params }),
            given: [toOwner, ...toOperation.params],
        },
        {
            entry: 'implementation params, params and data',
            run: () => runOf(() => useAction(called.renameItem))({ params, data }),
            given: [toOwner, ...toOperation.both],
        },
    ]

    test.each(runs)('of an entry that takes $entry', async ({ run, given }) => {
        expect(await run()).toEqual({ success: true, data: undefined })
        expect(received).toEqual(given)
    })

    test('is for the implementation params last rendered with, also by a run kept from before', async () => {
        const rendered: ReturnType<typeof useRemoveItem>['run'][] = []
        const Caller = ({ ownerId }: { ownerId: number }) => {
            rendered.push(useRemoveItem(ownerId).run)
            return null
        }
        const page = await formPage(<Caller ownerId={3} />)
        await page.render(<Caller ownerId={4} />)

        await rendered[0]({ params })
        expect(received).toEqual([{ owner: { params, implementationParams: { ownerId: 4 } } }, ...toOperation.params])
        await page.unmount()
    })

    test('is nothing when the schema refuses the data, which the action is not called with', async () => {
        const action = jest.spyOn(capabilities.rename, 'action')
        const run = runOf(() => useAction(called.rename))

        expect(await run({ params, data: { name: '' } })).toEqual({
            success: false,
            errorCode: 'BAD DATA',
            httpCode: 400,
            error: [expect.objectContaining({ path: ['name'], message: 'Navnet er tomt' })],
        })
        expect(action).not.toHaveBeenCalled()
        action.mockRestore()
    })
})

function useRemoveItem(ownerId: number) {
    const ofOwner = bind(under(clientCapabilities, 'items'), { implementationParams: { ownerId } })
    const remove = under(ofOwner, 'remove')
    return useAction(remove)
}

/** The `run` a component is given by the hook. */
function runOf<Run>(useGiven: () => { run: Run }): Run {
    const given: Run[] = []
    const Caller = () => {
        given.push(useGiven().run)
        return null
    }
    renderToStaticMarkup(<Caller />)
    return given[0]
}
