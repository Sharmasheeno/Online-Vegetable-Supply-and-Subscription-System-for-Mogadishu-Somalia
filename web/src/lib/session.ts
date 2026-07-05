export type UserRole = "ADMIN" | "SUPPLIER" | "RESTAURANT" | "DELIVERY_AGENT";

const TOKEN_KEY = "freshsupply.token";
const ROLE_KEY = "freshsupply.role";

export function saveSession(token: string, role: UserRole) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
  localStorage.setItem("token", token);
  localStorage.setItem("userRole", role);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("userRole");
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? localStorage.getItem("token");
}

export function getStoredRole(): UserRole | null {
  const role = localStorage.getItem(ROLE_KEY) ?? localStorage.getItem("userRole");
  if (
    role === "ADMIN" ||
    role === "SUPPLIER" ||
    role === "RESTAURANT" ||
    role === "DELIVERY_AGENT"
  ) {
    return role;
  }
  return null;
}

export function getDashboardPath(role: UserRole | null): string {
  switch (role) {
    case "ADMIN":
      return "/admin/dashboard";
    case "SUPPLIER":
      return "/supplier/dashboard";
    case "RESTAURANT":
      return "/restaurant/dashboard";
    case "DELIVERY_AGENT":
      return "/mobile-notice";
    default:
      return "/login";
  }
}
