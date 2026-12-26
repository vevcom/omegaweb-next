import { booleanKind } from './BooleanKind'
import { choicesKind } from './ChoicesKind'
import { clearableDateKind } from './ClearableDateKind'
import { colourKind } from './ColourKind'
import { dateKind } from './DateKind'
import { dropdownKind } from './DropdownKind'
import { fileKind } from './FileKind'
import { filesKind } from './FilesKind'
import { hiddenKind } from './HiddenKind'
import { inPlaceTextKind } from './InPlaceTextKind'
import { licenseKind } from './LicenseKind'
import { numberKind } from './NumberKind'
import { orderKind } from './OrderKind'
import { passwordKind } from './PasswordKind'
import { richTextKind } from './RichTextKind'
import { selectKind } from './SelectKind'
import { stringKind } from './StringKind'
import { textKind } from './TextKind'
import { userKind } from './UserKind'
import { usersKind } from './UsersKind'

/** Every kind of field. A kind is a file in this folder and a line here. */
export const kinds = {
    string: stringKind,
    password: passwordKind,
    text: textKind,
    number: numberKind,
    boolean: booleanKind,
    date: dateKind,
    clearableDate: clearableDateKind,
    select: selectKind,
    dropdown: dropdownKind,
    license: licenseKind,
    richText: richTextKind,
    colour: colourKind,
    file: fileKind,
    files: filesKind,
    choices: choicesKind,
    hidden: hiddenKind,
    order: orderKind,
    inPlaceText: inPlaceTextKind,
    user: userKind,
    users: usersKind,
}
