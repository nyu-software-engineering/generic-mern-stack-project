import { signToken } from "../../middleware/auth.js";

export const bearer = (userId) => `Bearer ${signToken(userId)}`;
