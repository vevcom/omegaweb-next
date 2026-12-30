import { buttonClassName } from '@/components/UI/buttonClassName'
import { vCardOf } from '@/lib/vCard'
import type { UserProfile } from '@/services/users/types'

type PropTypes = {
    user: Pick<UserProfile, 'username' | 'firstname' | 'lastname' | 'email'>,
}

/** Saves the user as a contact. The file is in the link itself, so it holds nothing the profile was not given. */
export default function SaveContactLink({ user }: PropTypes) {
    return (
        <a
            className={buttonClassName({
                variant: 'text',
                className: `
                    inline-block ml-[1em]
                    hover:underline
                    max-mobile:block max-mobile:w-fit max-mobile:ml-0 max-mobile:py-[0.5em] max-mobile:text-m
                `,
            })}
            href={`data:text/vcard;charset=utf-8,${encodeURIComponent(vCardOf(user))}`}
            download={`${user.username}.vcf`}
        >
            Lagre kontakt
        </a>
    )
}
