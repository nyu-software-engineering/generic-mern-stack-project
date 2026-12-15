import axios from "axios";

// Sends the new household to the back-end. The owner is whoever is logged in (read from their JWT).
// Returns { household, inviteLink } when it worked, { errors } when the form has a problem,
// or { unauthorized: true } when the user is not logged in anymore.
export const createHousehold = async (form) => {
  try {
    const { data } = await axios.post("/api/households", {
      name: form.name,
      address: form.address,
    });
    return data;
  } catch (error) {
    if (error.response && error.response.status === 400) {
      return { errors: error.response.data.errors || {} };
    }
    if (error.response && error.response.status === 401) {
      return { unauthorized: true };
    }
    throw error;
  }
};
