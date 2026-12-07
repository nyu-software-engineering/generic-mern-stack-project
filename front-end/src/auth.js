// The logged-in session lives in localStorage: the JWT from /api/login or
// /api/signup ("token") and the account it belongs to ("user").

export const getToken = () => localStorage.getItem("token");

export const getStoredUser = () => JSON.parse(localStorage.getItem("user") || "null");

// `data` is the login/signup response: { token, id, name, email }.
export function saveSession({ token, ...user }) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
  return user;
}

// Merge new fields (e.g. a changed name or photo) into the stored user.
export function updateStoredUser(changes) {
  localStorage.setItem("user", JSON.stringify({ ...getStoredUser(), ...changes }));
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

// Headers for API requests, e.g. authHeaders({ "Content-Type": "application/json" }).
// The profile and messages endpoints check the JWT. Other features' endpoints
// (listings, reviews) still read x-user-id, so it is sent too until they move to JWT.
export function authHeaders(extra = {}) {
  const token = getToken();
  const user = getStoredUser();
  return {
    ...extra,
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(user?.id && { "x-user-id": user.id }),
  };
}
