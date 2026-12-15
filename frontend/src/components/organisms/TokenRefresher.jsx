import { useEffect } from "react";
import { getCurrentUser, refreshToken } from "@/api/apiService";

export function TokenRefresher() {
  useEffect(() => {
    const logoutHandle = () => {
      localStorage.removeItem("token");
      localStorage.removeItem("username");
      localStorage.removeItem("userid");
      localStorage.removeItem("refreshtoken");
      window.location.assign("/login");
    };

    const refreshJwtToken = async () => {
      try {
        const data = {
          refreshToken: localStorage.getItem("refreshToken"),
        };
        const response = await refreshToken(data);
        localStorage.setItem("token", response.data.jwtToken);
      } catch {
        logoutHandle();
      }
    };

    const getUser = async () => {
      const token = localStorage.getItem("token");
      if (token) {
        try {
          await getCurrentUser(token);
        } catch (err) {
          if (err.response && err.response.status === 401) {
            refreshJwtToken();
          }
        }
      }
    };

    const interval = setInterval(getUser, 15000);
    return () => clearInterval(interval);
  }, []);

  return null;
}
