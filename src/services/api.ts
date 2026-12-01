// export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://warehousemanagementapi-production.up.railway.app"

export const LOGIN_URL = `${API_BASE_URL}/auth/login`;
export const PASSWORD_CHANGE_ACKNOWLEDGE_URL = `${API_BASE_URL}/auth/password-change/acknowledge`
export const PROFILE_URL = `${API_BASE_URL}/auth/profile`;

export const DASHBOARD_SUMMARY_URL = `${API_BASE_URL}/warehouse/dashboard/summary`;
export const DASHBOARD_LOCATIONS_URL = `${API_BASE_URL}/warehouse/dashboard/locations`;

export const DASHBOARD_SHUTTLES_URL = `${API_BASE_URL}/warehouse/dashboard/shuttle`
export const DASHBOARD_OCCUPANCY_HISTORY_URL = `${API_BASE_URL}/warehouse/dashboard/history`

export const DASHBAORD_PALLETS_LIST_URL = `${API_BASE_URL}/warehouse/dashboard/pallets`

export const AVAILABLE_PALLETS_URL = `${API_BASE_URL}/warehouse/available-pallets`;
export const AVAILABLE_PRODUCTS_URL = `${API_BASE_URL}/warehouse/products`;
export const AVAILABLE_LOCATIONS_URL = `${API_BASE_URL}/warehouse/available-locations`;

export const UNLOAD_PALLET_URL = `${API_BASE_URL}/warehouse/unload-pallet`;
export const LOAD_PALLET_URL = `${API_BASE_URL}/warehouse/load-pallet`;

export const ADMIN_USERS_LIST = `${API_BASE_URL}/auth/users`;