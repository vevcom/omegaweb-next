'use client'
import { Form } from '@/components/Form/Form'
import Checkbox from '@/components/UI/Checkbox'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { LanguageText } from '@/lib/languages'
import type { AppHref } from '@/lib/sites/href'

/** The kinds of the registration form beside every kind a form has: a box whose label ends in a link. */
export const registrationKinds = {
    ...Form.kinds,
    linkedBox: Form.defineKind.controlled<{
        writes: boolean,
        props: { link: { href: AppHref, text: LanguageText } },
    }>(false, ({ label, field, link }) => (
        <Checkbox
            checked={field.value === true}
            onChange={event => {
                field.set(event.target.checked)
                field.leave()
            }}
            onBlur={field.leave}
        >
            <span>
                {label}&nbsp;
                {/* Inside the box's label, so a click on it would tick the box too. A new tab keeps the form standing. */}
                <SiteLink href={link.href} target="_blank" onClick={event => event.stopPropagation()}>{link.text}</SiteLink>
            </span>
        </Checkbox>
    )),
}
