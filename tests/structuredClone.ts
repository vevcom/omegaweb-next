/**
 * Jest hands a test file the `structuredClone` of the process outside it, whose objects are not plain ones to code in
 * the file that compares prototypes, as Prisma 8 does. So what it gives is made of the file's own objects here.
 */
const cloneOutside = globalThis.structuredClone

globalThis.structuredClone = value => {
    const clone = cloneOutside(value)
    makePlain(clone)
    return clone
}

function makePlain(value: unknown) {
    if (typeof value !== 'object' || value === null) return
    const kind = Reflect.apply(Object.prototype.toString, value, [])
    if (kind === '[object Array]') Reflect.setPrototypeOf(value, Array.prototype)
    if (kind === '[object Object]') Reflect.setPrototypeOf(value, Object.prototype)
    Object.values(value).forEach(makePlain)
}
