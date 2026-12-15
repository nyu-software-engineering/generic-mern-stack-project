export const formatDate = (dateString) => {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    //change to be based on diff location later??
    month: "numeric",
    day: "numeric",
    year: "numeric",
  });
};

export const formatTime = (timeString) => {
  if (!timeString) return "";
  const [hours, minutes] = timeString.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-US", {
    //change to be based on diff location later??
    hour: "numeric",
    minute: "2-digit",
  });
};
