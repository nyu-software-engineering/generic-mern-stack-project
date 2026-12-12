const { verifyToken } = require("../utils/token");

// Protects private routes: only lets the request through with a valid JWT
// in the "Authorization: Bearer <token>" header, and puts the user on req.user.
const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Please log in to continue" });
  }

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.id, email: payload.email };
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Your session has expired, please log in again" });
  }
};

module.exports = requireAuth;
