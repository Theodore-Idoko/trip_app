import { getToken } from "../../auth";
import { API_BASE } from "../../apiBase";

export const isBackendOnline = async () => {
  const token = getToken();

  try {
    const response = await fetch(`${API_BASE}/api/status`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return response.ok;
  } catch {
    return false;
  }
};