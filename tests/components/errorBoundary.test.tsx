import ErrorBoundary from '@/app/(omegaweb)/error'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { ServiceError, Smorekopp } from '@/services/error'
import { describe, expect, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const shown = (error: unknown) => renderToStaticMarkup(
    <PageTitleProvider>
        <ErrorBoundary error={error} reset={() => undefined} />
    </PageTitleProvider>
)

describe('the error page', () => {
    test('shows the message of a service error and not its code', () => {
        const markup = shown(new ServiceError('BAD PARAMETERS', 'Det finnes ingen pris for 2026-12-31.'))

        expect(markup).toContain('<h3>Det finnes ingen pris for 2026-12-31.</h3>')
        expect(markup).not.toContain('BAD PARAMETERS')
    })

    test('shows the text of the code of a service error with no message', () => {
        expect(shown(new Smorekopp('NOT FOUND'))).toContain('<h3>Fant ikke ressursen</h3>')
    })

    test('shows any other error as before', () => {
        expect(shown(new Error('Noe annet'))).toContain('<h3>Noe annet</h3>')
        expect(shown('ingen feil')).toContain('<h3>Ukjent feil</h3>')
    })
})
