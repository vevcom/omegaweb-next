import { revuePages } from './config'
import { defineLinks } from '@/lib/sites/defineLinks'
import { userPath } from '@/lib/sites/userPath'
import type { AppHref } from '@/lib/sites/href'
import type { PagesMount } from '@/lib/sites/defineLinks'

export type RevueLinks = {
    frontpage: () => AppHref,
    revue: (revue: { year: number }) => AppHref,
    revueGroup: (revue: { year: number }, group: { name: string }) => AppHref,
    user: (user: { username: string }) => AppHref,
}

export const revueLinks: RevueLinks = defineLinks<PagesMount, RevueLinks>(href => ({
    frontpage: () => href(),
    revue: revue => href(`/${revue.year}`),
    revueGroup: (revue, group) => href(`/${revue.year}/groups/${encodeURIComponent(group.name)}`),
    user: user => href(userPath(user)),
}))(revuePages)
