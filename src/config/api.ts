// API Configuration
// Environment & URL resolution precedence:
//   1. Explicit URL overrides: NEXT_PUBLIC_API_BASE_URL / NEXT_PUBLIC_API_V24_BASE_URL
//   2. Explicit env preset: NEXT_PUBLIC_API_ENV ('production' | 'uat')
//   3. Deployment hostname: menumitra.com / www.menumitra.com -> 'production'
//   4. Branch default: DEFAULT_API_ENV ('uat' on UAT branch, 'production' on production_v2.4 branch)

export type ApiEnvironment = 'uat' | 'production';

export const DEFAULT_API_ENV: ApiEnvironment = 'production';

export const PRODUCTION_HOSTNAMES = new Set(['menumitra.com', 'www.menumitra.com']);

export const WEBSITE_API_PRESETS: Record<ApiEnvironment, string> = {
  production: 'https://172.105.63.43/production/2.4.0/website_api',
  uat: 'https://menusmitra.xyz/uat/2.4.0/website_api',
};

export const V24_ENV_PRESETS: Record<ApiEnvironment, string> = {
  production: 'https://172.105.63.43/production/2.4.0',
  uat: 'https://menusmitra.xyz/uat/2.4.0',
};

const isProductionHostname = (hostname?: string | null): boolean => {
  if (!hostname) return false;
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, '');
  return PRODUCTION_HOSTNAMES.has(normalized);
};

const extractHostname = (urlOrHost?: string): string | null => {
  if (!urlOrHost) return null;
  const trimmed = urlOrHost.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withProtocol).hostname;
  } catch {
    return null;
  }
};

export const resolveApiEnv = (): ApiEnvironment => {
  const raw = (process.env.NEXT_PUBLIC_API_ENV || '').trim().toLowerCase();
  if (raw === 'production' || raw === 'prod') return 'production';
  if (raw === 'uat') return 'uat';

  if (typeof window !== 'undefined' && window.location?.hostname) {
    if (isProductionHostname(window.location.hostname)) return 'production';
    return DEFAULT_API_ENV;
  }

  const deployUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.URL ||
    process.env.DEPLOY_PRIME_URL;
  const deployHost = extractHostname(deployUrl);
  if (deployHost && isProductionHostname(deployHost)) {
    return 'production';
  }

  return DEFAULT_API_ENV;
};

export const ACTIVE_API_ENV: ApiEnvironment = resolveApiEnv();

export const getWebsiteApiBaseUrl = (): string => {
  const override = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (override) return override;
  return WEBSITE_API_PRESETS[resolveApiEnv()];
};

export const getV24ApiBaseUrl = (): string => {
  const override = (process.env.NEXT_PUBLIC_API_V24_BASE_URL || '').trim().replace(/\/+$/, '');
  if (override) return override;
  return V24_ENV_PRESETS[resolveApiEnv()];
};

const API_CONFIG = {
  get baseUrl(): string {
    return getWebsiteApiBaseUrl();
  },
  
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
  return `${getWebsiteApiBaseUrl()}${API_CONFIG.endpoints[endpoint]}`;
};

// Export configuration
export default API_CONFIG;

// Export individual endpoints for convenience (resolved dynamically per deployment)
export const API_ENDPOINTS = {
  get REQUEST_DATA_REMOVAL(): string {
    return getApiUrl('requestDataRemoval');
  },
  get VERIFY_DATA_REMOVAL_OTP(): string {
    return getApiUrl('verifyDataRemovalOTP');
  },
  get CREATE_WEBSITE_BOOKING(): string {
    return getApiUrl('createWebsiteBooking');
  },
  get APP_METRICS_SUMMARY(): string {
    return getApiUrl('appMetricsSummary');
  },
  get ONBOARDING_CREATE(): string {
    return getApiUrl('onboardingCreate');
  },
  get GET_LATEST_DOWNLOADS(): string {
    return getApiUrl('getLatestDownloads');
  },
};

// Export base URL for other uses
export const API_BASE_URL = getWebsiteApiBaseUrl();
export const API_HEADERS = API_CONFIG.defaultHeaders;

// Helper function to get base domain (without /website_api path)
const getBaseDomain = (): string => {
  const baseUrl = getWebsiteApiBaseUrl();
  return baseUrl.replace(/\/(?:uat\/|production\/|local\/)?v?\d+(?:\.\d+)*\/website_api\/?$/, '');
};

// Helper function to get product download URL
export const getProductDownloadUrl = (filename: string): string => {
  return `${getBaseDomain()}/website/${filename}`;
};

export const PROD_DOWNLOAD_BASE_URL = 'https://172.105.63.43/website/downloads';

export const PRODUCT_DOWNLOAD_URLS = {
  mobileApp: `${PROD_DOWNLOAD_BASE_URL}/v2_4/MenuMitra-Mobile-2.4.0.apk`,
  posApp: `${PROD_DOWNLOAD_BASE_URL}/v2_4/MenuMitra-POS-2.4.0-x64.exe`,
} as const;

/**
 * Resolve product download URL from /get_latest_downloads, normalizing legacy
 * menu4.xyz download URLs onto the v2.4 server (172.105.63.43) and falling back
 * to the direct v2.4 installer URLs instead of '#'.
 */
export const resolveProductDownloadUrl = (
  item:
    | {
        download_url?: string | null;
        version_folder?: string | null;
        filename?: string | null;
      }
    | null
    | undefined,
  fallbackUrl: string
): string => {
  const apiUrl = item?.download_url?.trim();
  if (apiUrl) {
    if (/^https?:\/\/menu4\.xyz\/website\/downloads\//i.test(apiUrl)) {
      if (item?.version_folder && item?.filename) {
        return `${PROD_DOWNLOAD_BASE_URL}/${item.version_folder}/${item.filename}`;
      }
      return apiUrl.replace(
        /^https?:\/\/menu4\.xyz\/website\/downloads/i,
        PROD_DOWNLOAD_BASE_URL
      );
    }
    return apiUrl;
  }

  if (item?.version_folder && item?.filename) {
    return `${PROD_DOWNLOAD_BASE_URL}/${item.version_folder}/${item.filename}`;
  }

  return fallbackUrl;
};

// ============================================================================
// v2.4 API Configuration (Staff Auth, Outlets, Categories, Bulk Menu Upload)
// ============================================================================

export const V24_APP_VERSION = '2.4.0';
export const V24_APP_TYPE = 'website';
export const V24_APP_SOURCE = 'website';

export const V24_API_BASE_URL = getV24ApiBaseUrl();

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
  const base = (baseUrlOverride || getV24ApiBaseUrl()).replace(/\/+$/, '');
  return `${base}${V24_API_PATHS[endpoint]}`;
};

export const V24_API_ENDPOINTS = {
  get LOGIN(): string {
    return getV24ApiUrl('login');
  },
  get VERIFY_PIN(): string {
    return getV24ApiUrl('verifyPin');
  },
  get REFRESH_TOKEN(): string {
    return getV24ApiUrl('refreshToken');
  },
  get LOGOUT(): string {
    return getV24ApiUrl('logout');
  },
  get LISTVIEW_OUTLET(): string {
    return getV24ApiUrl('listviewOutlet');
  },
  get MENU_CATEGORY_LIST(): string {
    return getV24ApiUrl('menuCategoryList');
  },
  get MENU_CATEGORY_CREATE(): string {
    return getV24ApiUrl('menuCategoryCreate');
  },
  get BULK_UPLOAD_FILE(): string {
    return getV24ApiUrl('bulkUploadFile');
  },
  get GENERATE_SAMPLE_BULK_CSV(): string {
    return getV24ApiUrl('generateSampleBulkCsv');
  },
};
