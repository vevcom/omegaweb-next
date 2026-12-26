import { htmlContentClassName } from '@/components/Cms/CmsParagraph/htmlContentClassName'

/** The site's rendered markdown, with what the docs use beyond it: more headings, code and tables. */
export const docsContentClassName = `
    ${htmlContentClassName}
    max-w-[80ch]
    [&_h1]:text-xxl
    [&_h2]:text-xl [&_h2]:mt-8
    [&_h3]:text-l [&_h3]:mt-6 [&_h3]:mb-[.5em] [&_h3]:text-base-content
    [&_p]:mb-4
    [&_ul]:mb-4
    [&_ol]:mb-4
    [&_li]:text-m [&_li]:leading-[1.5]
    [&_code]:font-mono [&_code]:text-[0.9em] [&_code]:bg-base-200 [&_code]:px-1 [&_code]:rounded-sm
    [&_pre]:mb-4 [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre]:bg-base-200 [&_pre]:border [&_pre]:border-base-300
    [&_pre]:rounded-inner
    [&_pre_code]:p-0
    [&_table]:block [&_table]:mb-4 [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-m
    [&_:is(th,td)]:p-2 [&_:is(th,td)]:border [&_:is(th,td)]:border-base-300
    [&_:is(th,td):not([align])]:text-left
`
