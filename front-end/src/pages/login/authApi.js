import axios from "axios";

const CURRENT_USER_KEY = "splitleaseCurrentUser";
const TOKEN_KEY = "splitleaseToken";

// Sends the saved login token with every request, so protected back-end routes know who is logged in.
axios.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Sends the email and password to the back-end, which checks them against the accounts in the database.
// Returns the logged-in user (and keeps their login token), or null if the email or password is wrong.
export const login = async (email, password) => {
  try {
    const { data } = await axios.post("/api/login", { email, password });
    saveToken(data.token);
    return data.user;
  } catch (error) {
    if (error.response && error.response.status === 401) return null;
    throw error;
  }
};

// Sends the sign-up form to the back-end, which saves the account to the database.
// Returns { user } when the account is created (and keeps its login token), or { errors } describing what to fix.
export const register = async (form) => {
  try {
    const { data } = await axios.post("/api/register", form);
    saveToken(data.token);
    return { user: data.user };
  } catch (error) {
    const errors = error.response && error.response.data && error.response.data.errors;
    if (errors) return { errors };
    throw error;
  }
};

// Remembers who is logged in so other pages can use it (the password is never saved).
export const saveCurrentUser = (user) => {
  try {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
  } catch {
    // storage can be blocked (e.g. private browsing); the app still works without it
  }
};

// Returns the logged-in user, or null if nobody has logged in yet.
export const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_USER_KEY));
  } catch {
    return null;
  }
};

// Keeps the JSON Web Token the back-end sends after sign-up or login.
export const saveToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage can be blocked (e.g. private browsing); the app still works without it
  }
};

// Returns the saved login token, or null if there is none.
export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

// Logs the user out on this device by forgetting their token and saved user.
export const logout = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(CURRENT_USER_KEY);
  } catch {
    // storage can be blocked; nothing to clear in that case
  }
};
