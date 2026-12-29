import CreateShopForm from './CreateShopForm'
import { CreateShopSubmitter } from './ShopSubmitters'
import { texts } from './texts'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { Form } from '@/components/Form/Form'
import HeaderItemLink from '@/components/HeaderItems/HeaderItemLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { sortObjectsByName } from '@/lib/sortObjects'
import { shopServerCapabilities } from '@/capabilities/shop/shop/serverCapabilities'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { faArrowRight, faBox, faStore } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

const { page, generateMetadata } = serverPage({
    operation: () => shopServerCapabilities.readMany({}),
    capabilities: () => ({
        // The product catalogue is for those who administer products across shops.
        administerProducts: { capability: productCapabilities.readMany },
        create: { capability: shopCapabilities.create },
    }),
    metadata: () => ({ title: texts.shops }),
    render: ({ data: shops, allowed, pickText }) => (
        <PageWrapper
            headerItem={
                <div className="flex items-center gap-[1em]">
                    {allowed.administerProducts.authorized && (
                        <HeaderItemLink href={appHref('/shop/products')} label={texts.products} icon={faBox} />
                    )}
                    <Form.Allowed submitter={CreateShopSubmitter}>
                        <AddHeaderItemPopUp popUpKey="createShop">
                            <div className="min-w-[50vw]">
                                <WithGroups
                                    when={allowed.create.authorized}
                                    fallback={<Skeleton className="h-[30rem] w-full" />}
                                >
                                    <CreateShopForm />
                                </WithGroups>
                            </div>
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                </div>
            }
        >
            {shops.length === 0 ? (
                <p className="text-base-content/80">{pickText(texts.noShops)}</p>
            ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
                    {sortObjectsByName(shops).map(shop => (
                        <SiteLink
                            key={shop.id}
                            href={appHref(`/shop/${shop.id}`)}
                            className="
                                group flex flex-col gap-3 rounded-round bg-base-200 p-5 text-base-content no-underline
                                transition-colors duration-300
                                hover:bg-base-300 hover:no-underline
                            "
                        >
                            <span className="
                                grid size-12 place-items-center rounded-full bg-primary text-primary-content
                                [&_svg]:text-inherit
                            ">
                                <FontAwesomeIcon icon={faStore} className="size-5!" />
                            </span>
                            <h2 className="m-0 text-l">{shop.name}</h2>
                            {shop.description && (
                                <p className="m-0 text-s text-base-content/80 line-clamp-3">{shop.description}</p>
                            )}
                            <span className="
                                mt-auto flex items-center gap-2 pt-2 text-s font-medium text-primary
                                [&_svg]:text-inherit
                            ">
                                {pickText(texts.goToShop)}
                                <FontAwesomeIcon icon={faArrowRight} className="
                                    size-3! transition-transform duration-300
                                    group-hover:translate-x-1
                                " />
                            </span>
                        </SiteLink>
                    ))}
                </div>
            )}
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
