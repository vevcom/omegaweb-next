import { ClassLevelConfig } from '@/services/groups/constants'
import type { UserPagingReturn } from '@/services/users/types'

export function classLabelOf(user: UserPagingReturn) {
    return user.class && (ClassLevelConfig[user.class].year ?? ClassLevelConfig[user.class].name)
}
