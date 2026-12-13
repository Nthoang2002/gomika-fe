/**
 * The DevSport admin screens under /devsport are an earlier copy of DevSport Admin
 * (devsport-admin-web), which is the one DevSport uses. They stay in the code but are only
 * mounted when the build sets VITE_DEVSPORT_ADMIN_PREVIEW=true.
 */
export const DEVSPORT_ADMIN_PREVIEW = import.meta.env.VITE_DEVSPORT_ADMIN_PREVIEW === "true";
