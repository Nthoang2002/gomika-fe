import { Navigate, Route, Routes } from "react-router-dom";
import { DsLayout } from "./DsLayout";
import { DsOverview } from "./DsOverview";
import { DsCategories, DsProductDetail, DsProducts, DsStock } from "./DsProducts";
import { DsPublish, DsPublishPick } from "./DsPublish";
import { DsOrders } from "./DsOrders";
import { DsBanners, DsBestSellers, DsFeaturedCategories, DsFlashSale, DsPosts, DsSeo } from "./DsWebsite";

export { DsLogin } from "./DsLogin";

/** DevSport admin (Figma DEVSPORT > Admin, screens 02–20) under /devsport. */
export function DevSportRoutes() {
  return (
    <Routes>
      <Route element={<DsLayout />}>
        <Route index element={<DsOverview />} />
        <Route path="products" element={<DsProducts />} />
        <Route path="products/:productId" element={<DsProductDetail />} />
        <Route path="products/:productId/publish" element={<DsPublish />} />
        <Route path="publish" element={<DsPublishPick />} />
        <Route path="categories" element={<DsCategories />} />
        <Route path="stock" element={<DsStock />} />
        <Route path="orders" element={<DsOrders />} />
        <Route path="banners" element={<DsBanners />} />
        <Route path="featured-categories" element={<DsFeaturedCategories />} />
        <Route path="flash-sale" element={<DsFlashSale />} />
        <Route path="best-sellers" element={<DsBestSellers />} />
        <Route path="posts" element={<DsPosts />} />
        <Route path="seo" element={<DsSeo />} />
        <Route path="*" element={<Navigate to="/devsport" replace />} />
      </Route>
    </Routes>
  );
}
