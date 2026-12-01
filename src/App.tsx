import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { SessionProvider, useSession } from "./session";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { BusinessSelectPage } from "./pages/BusinessSelectPage";
import { AcceptInvitationPage } from "./pages/AcceptInvitationPage";
import { AppLayout } from "./pages/AppLayout";
import { OverviewPage } from "./pages/OverviewPage";
import { BusinessProfilePage } from "./pages/BusinessProfilePage";
import { MembersPage } from "./pages/MembersPage";
import { RolesPage } from "./pages/RolesPage";
import { AuditLogPage } from "./pages/AuditLogPage";

function RequireLogin({ children }: { children: ReactNode }) {
  const { me, loading } = useSession();
  const location = useLocation();
  if (loading) return <div className="center muted">Đang tải…</div>;
  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <>{children}</>;
}

function RequireBusiness({ children }: { children: ReactNode }) {
  const { business } = useSession();
  if (!business) return <Navigate to="/businesses" replace />;
  return <>{children}</>;
}

function Routed() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route
        path="/invitations/accept"
        element={
          <RequireLogin>
            <AcceptInvitationPage />
          </RequireLogin>
        }
      />
      <Route
        path="/businesses"
        element={
          <RequireLogin>
            <BusinessSelectPage />
          </RequireLogin>
        }
      />
      <Route
        path="/app"
        element={
          <RequireLogin>
            <RequireBusiness>
              <AppLayout />
            </RequireBusiness>
          </RequireLogin>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="business" element={<BusinessProfilePage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="audit" element={<AuditLogPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <SessionProvider>
      <Routed />
    </SessionProvider>
  );
}
