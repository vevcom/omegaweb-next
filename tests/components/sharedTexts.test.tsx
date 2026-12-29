import { Form } from '@/components/Form/Form'
import SimpleTable from '@/components/Table/SimpleTable'
import Button from '@/components/UI/Button'
import Checkbox from '@/components/UI/Checkbox'
import FileInput from '@/components/UI/FileInput'
import { SelectString } from '@/components/UI/Select'
import LanguageProvider from '@/contexts/Language'
import { expect, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Language } from '@/lib/languages'

const text = { nb: 'Navn', nn: 'Namn', en: 'Name' }

test.each<[Language, string]>([['nb', 'Navn'], ['nn', 'Namn'], ['en', 'Name']])(
    'what the shared components are given is shown in %s, and a plain string as it is',
    (language, shown) => {
        const rendered = renderToStaticMarkup(
            <LanguageProvider language={language}>
                <Form.Section legend={text}>
                    <Button><i>Ikon</i> Lagre</Button>
                    <Button title={text} aria-label={text}>{text}</Button>
                    <Checkbox label={text} />
                    <FileInput name="file" label={text} />
                    <SelectString label={text} options={[{ value: 'a', label: text }, { value: 'b' }]} />
                    <SimpleTable header={[text, 'Verv']} body={[['Ola', 'Leder']]} />
                </Form.Section>
            </LanguageProvider>
        )

        const others = Object.values(text).filter(other => other !== shown)
        expect(rendered.split(shown)).toHaveLength(10)
        for (const other of others) expect(rendered).not.toContain(other)
        expect(rendered).toContain('<i>Ikon</i> Lagre')
        expect(rendered).toContain('<th>Verv</th>')
        expect(rendered).toMatch(/<option value="b"[^>]*>b</)
    }
)
