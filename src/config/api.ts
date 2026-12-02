// API Configuration
// Single production base URL
// Can be overridden by NEXT_PUBLIC_API_BASE_URL environment variable

const API_CONFIG = {
  // Production base URL
  // Can be overridden by NEXT_PUBLIC_API_BASE_URL environment variable
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || 'https://menu4.xyz/v2.3/website_api',
  // Development base URL  : https://menu4.xyz
  // Production base URL : https://menusmitra.xyz
  // baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || 'https://menusmitra.xyz/v2.3/website_api',
  
  // API Endpoints
  endpoints: {
    // Data Removal APIs
    requestDataRemoval: '/request_data_removal',
    verifyDataRemovalOTP: '/verify_data_removal_otp',
    
    // Booking API
    createWebsiteBooking: '/create_website_booking',
    
    // Investor Stats API
    appMetricsSummary: '/app_metrics_summary',
    
    // Onboarding API
    onboardingCreate: '/onboarding/create',
    
    // Downloads API
    getLatestDownloads: '/get_latest_downloads',
  },
  
  // Default headers
  defaultHeaders: {
    'Content-Type': 'application/json',
  },
};

// Helper function to get full API URL
export const getApiUrl = (endpoint: keyof typeof API_CONFIG.endpoints): string => {
  return `${API_CONFIG.baseUrl}${API_CONFIG.endpoints[endpoint]}`;
};

// Export configuration
export default API_CONFIG;

// Export individual endpoints for convenience
export const API_ENDPOINTS = {
  REQUEST_DATA_REMOVAL: getApiUrl('requestDataRemoval'),
  VERIFY_DATA_REMOVAL_OTP: getApiUrl('verifyDataRemovalOTP'),
  CREATE_WEBSITE_BOOKING: getApiUrl('createWebsiteBooking'),
  APP_METRICS_SUMMARY: getApiUrl('appMetricsSummary'),
  ONBOARDING_CREATE: getApiUrl('onboardingCreate'),
  GET_LATEST_DOWNLOADS: getApiUrl('getLatestDownloads'),
};

// Export base URL for other uses
export const API_BASE_URL = API_CONFIG.baseUrl;
export const API_HEADERS = API_CONFIG.defaultHeaders;

// Helper function to get base domain (without /v2.3/website_api path)
const getBaseDomain = (): string => {
  const baseUrl = API_CONFIG.baseUrl;
  return baseUrl.replace(/\/v2(?:\.\d+)?\/website_api\/?$/, '');
};

// Helper function to get product download URL
export const getProductDownloadUrl = (filename: string): string => {
  return `${getBaseDomain()}/website/${filename}`;
};

// ============================================================================
// v2.4 API Configuration (Staff Auth, Outlets, Categories, Bulk Menu Upload)
// ============================================================================

export const V24_APP_VERSION = '2.4.0';
export const V24_APP_TYPE = process.env.NEXT_PUBLIC_API_V24_APP_TYPE || 'admin';
export const V24_APP_SOURCE = 'website';

export const V24_ENV_PRESETS = {
  production: 'https://menu4.xyz/production/2.4.0',
  uat: 'https://menusmitra.xyz/uat/2.4.0',
  local: 'http://localhost:8000/local/2.4.0',
} as const;

export const V24_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_V24_BASE_URL || V24_ENV_PRESETS.production
).replace(/\/+$/, '');

export const V24_API_PATHS = {
  login: '/common/login',
  verifyPin: '/common/verify_pin',
  refreshToken: '/common/refresh_token',
  logout: '/common/logout',
  listviewOutlet: '/admin/listview_outlet',
  menuCategoryList: '/pos/menu_category_list',
  menuCategoryCreate: '/pos/menu_category_create',
  bulkUploadFile: '/website_api/bulk_upload_file',
  generateSampleBulkCsv: '/website_api/generate_sample_bulk_csv',
} as const;

export type V24EndpointKey = keyof typeof V24_API_PATHS;

export const getV24ApiUrl = (
  endpoint: V24EndpointKey,
  baseUrlOverride?: string
): string => {
  const base = (baseUrlOverride || V24_API_BASE_URL).replace(/\/+$/, '');
  return `${base}${V24_API_PATHS[endpoint]}`;
};

export const V24_API_ENDPOINTS = {
  LOGIN: getV24ApiUrl('login'),
  VERIFY_PIN: getV24ApiUrl('verifyPin'),
  REFRESH_TOKEN: getV24ApiUrl('refreshToken'),
  LOGOUT: getV24ApiUrl('logout'),
  LISTVIEW_OUTLET: getV24ApiUrl('listviewOutlet'),
  MENU_CATEGORY_LIST: getV24ApiUrl('menuCategoryList'),
  MENU_CATEGORY_CREATE: getV24ApiUrl('menuCategoryCreate'),
  BULK_UPLOAD_FILE: getV24ApiUrl('bulkUploadFile'),
  GENERATE_SAMPLE_BULK_CSV: getV24ApiUrl('generateSampleBulkCsv'),
};
