import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig, AxiosResponse } from 'axios';

export interface ApiNormalizedError {
  message: string;
  status?: number;
  originalError?: any;
}

export const createApiClient = (baseURL?: string): AxiosInstance => {
  const api = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    timeout: 10000,
  });

  // Request Interceptor
  api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      // Can inject generic auth tokens or modify headers here if needed
      // (Note: Supabase requests go through supabase-js directly)
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response Interceptor
  api.interceptors.response.use(
    (response: AxiosResponse) => {
      // Return response seamlessly for 2xx status codes
      return response;
    },
    (error: AxiosError | any) => {
      // Normalize error shape for UI consumption
      const normalizedError: ApiNormalizedError = {
        message: 'An unexpected error occurred.',
        status: error.response?.status,
        originalError: error,
      };

      if (error.response) {
        // The server responded with a non-2xx status code
        const data = error.response.data as any;
        // Attempt to extract meaningful message from the API's standard payload
        normalizedError.message = data?.message || data?.error || `Server Error: ${error.response.status}`;
      } else if (error.request) {
        // The request was made but no response was received (e.g. timeout, no internet)
        normalizedError.message = 'Network error: No response from the server. Please check your connection.';
      } else {
        // Something went wrong setting up the request
        normalizedError.message = error.message;
      }

      // Reject the promise with the normalized error so UI catches a standard object
      return Promise.reject(normalizedError);
    }
  );

  return api;
};

// Default generic API client.
// External services like OpenWeather can either use this directly or call createApiClient('https://api.openweathermap.org/data/2.5')
export const apiClient = createApiClient();
