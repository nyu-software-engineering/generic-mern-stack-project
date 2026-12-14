import axios from "axios";

export const getHouseholdExpenses = async (householdId) => {
  const { data } = await axios.get(`/api/households/${householdId}/expenses`);
  return data;
};

export const createHouseholdExpense = async (householdId, form) => {
  const isRecurring = form.expenseType === "recurring";

  const payload = {
    name: form.name,
    description: form.description,
    amount: form.amount,
    recipientMode: form.recipientMode,
    splitMode: form.splitMode,
    ...(form.recipientMode === "specific"
      ? { recipientMemberIds: form.recipientMemberIds }
      : {}),
    ...(form.splitMode === "custom"
      ? { recipientPercentages: form.recipientPercentages }
      : {}),
    ...(isRecurring
      ? { frequency: "monthly" }
      : { expenseType: form.expenseType }),
  };

  const endpoint = isRecurring
    ? `/api/households/${householdId}/recurring-bills`
    : `/api/households/${householdId}/expenses`;

  try {
    const { data } = await axios.post(endpoint, payload);
    return data;
  } catch (error) {
    if (error.response?.data?.errors) {
      return { errors: error.response.data.errors };
    }

    if (error.response?.data?.error) {
      return { error: error.response.data.error };
    }

    throw error;
  }
};

export const settleExpense = async (householdId, expenseId) => {
  try {
    const { data } = await axios.post(
      `/api/households/${householdId}/expenses/${expenseId}/settlements`,
    );

    return data;
  } catch (error) {
    if (error.response?.data?.error) {
      return { error: error.response.data.error };
    }

    throw error;
  }
};