import { authorize } from "../_lib/authz.js";
import { canUseReport, hasBranch } from "../_lib/registry.js";
import { json, errorJson } from "../_lib/http.js";

export async function onRequestGet(context) {
  try {
    const { user } = await authorize(context);
    const allowedStores = ["corro", "cavali"].filter(store => hasBranch(user, store));
    if (!canUseReport(user, "po_intelligence") || !allowedStores.length) {
      return errorJson("P.O. Intelligence access is not configured for this account", 403, "report_access_denied");
    }
    return json({
      ok: true,
      email: user.email,
      user: user.name,
      accessRaw: user.accessRaw,
      branchRaw: user.branchRaw,
      reportAccess: user.reportAccess.tokens,
      reportAccessAll: user.reportAccess.all,
      branchAccess: user.branchAccess.tokens,
      branchAccessAll: user.branchAccess.all,
      allowedStores,
    });
  } catch (e) {
    return errorJson(e?.message || "Access check failed", Number(e?.status || 500), e?.code || "access_check_failed");
  }
}
