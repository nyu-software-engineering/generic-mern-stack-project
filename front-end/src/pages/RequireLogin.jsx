import { useState, useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import axios from "axios";

function RequireLogin() {
  const token = localStorage.getItem("token");
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    if (!token) {
      return;
    }

    axios
      .get("/api/users/me", { headers: { Authorization: "Bearer " + token } })
      .then(() => {
        setStatus("allowed");
      })
      .catch((err) => {
        console.error(err);
        if (err.response && err.response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
        }
        setStatus("denied");
      });
  }, [token]);

  if (!token || status === "denied") {
    return <Navigate to="/login" replace />; // remove the auth page from history so back button goes to actual page
  }

  if (status === "loading") {
    return <p className="p-8 text-center text-gray-600">Loading...</p>;
  }

  // whatever private page matched the initial url 
  return <Outlet />;
}

export default RequireLogin;