import PermissionCategory from './PermissionCategory'
import { permissionCategories } from '@/services/permissions/constants'
import type { PropTypes as PropTypesCategory } from './PermissionCategory'

type PropTypes = Pick<PropTypesCategory, 'renderBesidePermission' | 'noteOfPermission'>

export default function DisplayAllPermissions({ renderBesidePermission, noteOfPermission }: PropTypes) {
    return permissionCategories.map(category =>
        <PermissionCategory
            key={category}
            category={category}
            renderBesidePermission={renderBesidePermission}
            noteOfPermission={noteOfPermission}
        />
    )
}
