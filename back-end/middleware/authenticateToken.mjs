import jwt from "jsonwebtoken";
import User from "../models/User.mjs";

const authenticateToken = async (req, res, next) => {
  // fmt Bearer <token>
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Not logged in",
    });
  }

  const token = authHeader.split(" ")[1];
  let payload;

  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Please log in again",
    });
  }

  let user;

  try {
    user = await User.findById(payload.id);
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      success: false,
      message: "Could not check your login",
    });
  }

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Account not found, please log in again",
    });
  }

  req.user = user;
  next();
};

export default authenticateToken;
