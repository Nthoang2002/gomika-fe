import { Navigate, Route, Routes } from "react-router-dom";
import { DsLayout } from "./DsLayout";
import { DsOverview } from "./DsOverview";

export { DsLogin } from "./DsLogin";

/** DevSport admin (Figma DEVSPORT > Admin, screens 02–20) under /devsport. */
export function DevSportRoutes() {
  return (
    <Routes>
      <Route element={<DsLayout />}>
        <Route index element={<DsOverview />} />
        <Route path="*" element={<Navigate to="/devsport" replace />} />
      </Route>
    </Routes>
  );
}
