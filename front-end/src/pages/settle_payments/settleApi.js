import axios from "axios";

export const settlePayment = async (householdId, payment) => {
  try {
    const { data } = await axios.post(
      `/api/households/${householdId}/settle`,
      payment,
    );

    return data;
  } catch (error) {
    if (
      error.response &&
      error.response.status < 500 &&
      error.response.data
    ) {
      return { error: error.response.data.error };
    }

    throw error;
  }
};

export const getDebts = async (householdId) => {
  const { data } = await axios.get(
    `/api/households/${householdId}/debts`,
  );

  return data;
};