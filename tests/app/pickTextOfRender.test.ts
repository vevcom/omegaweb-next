import { mockBrowser } from './requestHeaders'
import { renderFor } from './serverRender'
// eslint-disable-next-line no-restricted-imports -- A test of the server's own, which #pickText does not lead to in jest.
import { usePickText } from '@/contexts/pickTextOfRender'
import { expect, test } from '@jest/globals'
import { createElement } from 'react'

test('a server component picks in the language of its request, with nothing handed to it', async () => {
    const shown: string[] = []
    const Component = () => {
        shown.push(usePickText()({ nb: 'Lagre', nn: 'Lagre det', en: 'Save' }))
        return null
    }

    for (const language of ['en', undefined, 'nn']) {
        mockBrowser.language = language
        await renderFor(null, createElement('div', null, createElement(Component)))
    }
    expect(shown).toEqual(['Save', 'Lagre', 'Lagre det'])
})
