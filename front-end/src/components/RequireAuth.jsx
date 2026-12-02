import { Navigate } from "react-router-dom";
import { getToken } from "../auth";

// Sends guests to the login page. (The server still checks the token on every
// request; this only avoids showing a broken page.)
export default function RequireAuth({ children }) {
  return getToken() ? children : <Navigate to="/" replace />;
}
