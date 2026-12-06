import { Navigate, Route, Routes } from "react-router-dom";
import { DsLayout } from "./DsLayout";
import { DsOverview } from "./DsOverview";
import { DsCategories, DsProductDetail, DsProducts, DsStock } from "./DsProducts";
import { DsPublish, DsPublishPick } from "./DsPublish";
import { DsOrders } from "./DsOrders";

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
        <Route path="*" element={<Navigate to="/devsport" replace />} />
      </Route>
    </Routes>
  );
}
