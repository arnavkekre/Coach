import axios from "axios";

const getBaseURL = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  if (typeof window !== "undefined" && window.location.hostname.includes("azurestaticapps.net")) {
    return "https://arnav-coach-student-2026-hzbeh5epchg8g8ec.indiasouthcentral-01.azurewebsites.net";
  }

  if (import.meta.env.PROD) {
    return "/api";
  }

  return "http://localhost:8000";
};

const api = axios.create({
  baseURL: getBaseURL(),
});

api.interceptors.request.use((config) => {
  const oidcStorage = Object.keys(sessionStorage).find((key) =>
    key.startsWith("oidc.user:")
  );

  if (oidcStorage) {
    try {
      const user = JSON.parse(sessionStorage.getItem(oidcStorage));
      if (user?.id_token) {
        config.headers.Authorization = `Bearer ${user.id_token}`;
      }
    } catch (e) {
      console.error("Failed to parse Cognito session in API interceptor", e);
    }
  }

  return config;
});

export default api;
