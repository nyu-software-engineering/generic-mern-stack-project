const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireTrustedOrigin(req, res, next) {
  if (safeMethods.has(req.method) || req.app.locals.authConfig.allowedOrigins.includes(req.get("Origin"))) {
    return next();
  }
  return res.status(403).json({
    error: { code: "INVALID_ORIGIN", message: "The request origin is not trusted." },
  });
}
