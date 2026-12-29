import Flair from '@/components/Flair/Flair'
import { userLib } from '@/services/users/lib'
import type { UserFiltered } from '@/services/users/types'


// TODO: Fix flairs / badges
export default function UserDisplayName({
    user,
    width,
}: {
    user: Pick<UserFiltered, 'firstname' | 'lastname' | 'flairs'>,
    width: number,
}) {
    return <div className="
        flex flex-row items-center
        [&>span]:mr-[0.3rem]
    ">
        <span>{userLib.fullName(user)}</span>

        {user.flairs.map((flair, index) => (
            <Flair key={index} flair={flair} width={width} />
        ))}
    </div>
}
