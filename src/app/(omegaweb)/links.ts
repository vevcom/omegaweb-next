import { omegaPages } from './config'
import { defineLinks } from '@/lib/sites/defineLinks'
import { userPath } from '@/lib/sites/userPath'
import { formatVevenUri } from '@/lib/urlEncoding'
import type { AppHref } from '@/lib/sites/href'
import type { PagesMount } from '@/lib/sites/defineLinks'

/** The pages of Omega's site that the kits, the other sites and the services link to. */
export type OmegaLinks = {
    frontpage: () => AppHref,
    committee: (committee: { shortName: string }) => AppHref,
    committeePage: (committee: { shortName: string }, page: string) => AppHref,
    interestGroup: (interestGroup: { id: number }) => AppHref,
    user: (user: { username: string }) => AppHref,
    userPage: (user: { username: string }, page: string) => AppHref,
    userNotifications: (user: { username: string }) => AppHref,
    userSettings: (user: { username: string }) => AppHref,
    news: (news: { articleName: string, id: number }) => AppHref,
    article: (category: { name: string }, article: { name: string, id: number }) => AppHref,
    ombul: (ombul: { year: number, name: string, id: number }) => AppHref,
    omegaquotes: () => AppHref,
}

export const omegaLinks: OmegaLinks = defineLinks<PagesMount, OmegaLinks>(href => ({
    frontpage: () => href(),
    committee: committee => href(`/committees/${encodeURIComponent(committee.shortName)}`),
    committeePage: (committee, page) => href(`/committees/${encodeURIComponent(committee.shortName)}/${page}`),
    interestGroup: interestGroup => href(`/interest-groups/${interestGroup.id}`),
    user: user => href(userPath(user)),
    userPage: (user, page) => href(userPath(user, page)),
    userNotifications: user => href(userPath(user, 'notifications')),
    userSettings: user => href(userPath(user, 'settings')),
    news: news => href(`/news/${formatVevenUri(news.articleName, news.id)}`),
    article: (category, article) => href(
        `/articles/${encodeURIComponent(category.name)}/${formatVevenUri(article.name, article.id)}`
    ),
    ombul: ombul => href(`/ombul/${ombul.year}/${formatVevenUri(ombul.name, ombul.id)}`),
    omegaquotes: () => href('/omegaquotes'),
}))(omegaPages)
