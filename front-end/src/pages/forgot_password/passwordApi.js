import axios from "axios";

// Asks the back-end to make a password reset link for this email.
// Returns { message } (the same answer whether or not the email has an account), or { error } to show.
export const requestPasswordReset = async (email) => {
  try {
    const { data } = await axios.post("/api/forgot-password", { email });
    return { message: data.message };
  } catch (error) {
    if (error.response && error.response.data && error.response.data.error) {
      return { error: error.response.data.error };
    }
    throw error;
  }
};

// Sends the token from the reset link and the new password to the back-end.
// Returns { message } when the password was changed, or { error } to show.
export const resetPassword = async (token, password, confirmPassword) => {
  try {
    const { data } = await axios.post("/api/reset-password", {
      token,
      password,
      confirmPassword,
    });
    return { message: data.message };
  } catch (error) {
    if (error.response && error.response.data && error.response.data.error) {
      return { error: error.response.data.error };
    }
    throw error;
  }
};
