import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { productOperations } from '@/services/shop/product/operations'
import { createImageInCollectionAdministratedBy } from 'tests/imageCollections'
import { describe, expect, test } from '@jest/globals'

const shopAdmin = Session.fromJsObject({ user: null, permissions: ['SHOP_ADMIN'], memberships: [] })

const createProduct = (name: string) => productOperations.create({
    data: { name, description: '' },
    session: shopAdmin,
})

describe('product photos', () => {
    test('a new product gets an empty cms image of its own', async () => {
        const product = await createProduct('Fotovare')

        const image = await prisma.cmsImage.findUniqueOrThrow({ where: { id: product.imageId } })
        expect(image.imageId).toBeNull()
    })

    test('the catalogue may change a product\'s photo', async () => {
        const product = await createProduct('Fotovare to')

        await expect(productOperations.updateCmsImage({
            implementationParams: { productId: product.id },
            params: { cmsImageId: product.imageId },
            data: { name: 'fotovare-to-bilde' },
            session: shopAdmin,
        })).resolves.toMatchObject({ name: 'fotovare-to-bilde' })
    })

    test('the photo of another product cannot be changed through this one', async () => {
        const product = await createProduct('Fotovare tre')
        const other = await createProduct('Fotovare fire')

        await expect(productOperations.updateCmsImage({
            implementationParams: { productId: product.id },
            params: { cmsImageId: other.imageId },
            data: { name: 'kapret' },
            session: shopAdmin,
        })).rejects.toThrow(new Smorekopp('DISSALLOWED'))
    })

    test('a session without access to the product may not change its photo', async () => {
        const product = await createProduct('Fotovare fem')

        await expect(productOperations.updateCmsImage({
            implementationParams: { productId: product.id },
            params: { cmsImageId: product.imageId },
            data: { name: 'uautorisert' },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })

    test('an image is linked in only by someone who administrates its collection', async () => {
        const product = await createProduct('Fotovare seks')
        const imageId = await createImageInCollectionAdministratedBy('fotovare-samling')
        const linkImage = (session: typeof shopAdmin) => productOperations.updateCmsImage({
            implementationParams: { productId: product.id },
            params: { cmsImageId: product.imageId },
            data: { imageId },
            session,
        })

        await expect(linkImage(shopAdmin))
            .rejects.toMatchObject({ errors: [{ message: 'Du kan bare bruke bilder fra samlinger du administrerer' }] })
        const imageAdmin = Session.fromJsObject({ user: null, permissions: ['SHOP_ADMIN', 'IMAGE_ADMIN'], memberships: [] })
        await expect(linkImage(imageAdmin)).resolves.toMatchObject({ imageId })
    })

    test('an uploaded photo is the product\'s, and lies among the photos of the products', async () => {
        const product = await createProduct('Fotovare sju')

        const { imageId } = await uploadPhoto(product.id)

        expect(await photoOf(product.id)).toMatchObject({ id: imageId, collection: { special: 'PRODUCTIMAGES' } })
    })

    test('one who administrates the shops, and no album, picks the photo of a product for another', async () => {
        const { imageId } = await uploadPhoto((await createProduct('Fotovare aatte')).id)
        const other = await createProduct('Fotovare ni')

        await productOperations.updateCmsImage({
            implementationParams: { productId: other.id },
            params: { cmsImageId: other.imageId },
            data: { imageId: imageId ?? undefined },
            session: shopAdmin,
        })

        expect(await photoOf(other.id)).toMatchObject({ id: imageId })
    })

    test('a photo in another collection is still shown, and stays there when a new one is uploaded', async () => {
        const product = await createProduct('Fotovare ti')
        const albumImageId = await createImageInCollectionAdministratedBy('fotovare-album')
        await prisma.cmsImage.update({ where: { id: product.imageId }, data: { imageId: albumImageId } })
        const { collectionId } = await prisma.image.findUniqueOrThrow({ where: { id: albumImageId } })

        const shown = await productOperations.read({ params: { productId: product.id }, session: shopAdmin })
        expect(shown.image.image).toMatchObject({ id: albumImageId, collectionId })

        await uploadPhoto(product.id)
        expect(await prisma.image.findUnique({ where: { id: albumImageId } })).toMatchObject({ collectionId })
    })
})

function uploadPhoto(productId: number) {
    return productOperations.uploadImage({
        params: { productId },
        data: {
            imageAlt: 'En vare',
            imageFile: new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'vare.svg', { type: 'image/svg+xml' }),
        },
        session: shopAdmin,
    })
}

async function photoOf(productId: number) {
    const { image } = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
        select: { image: { select: { image: { include: { collection: true } } } } },
    })
    return image.image
}
