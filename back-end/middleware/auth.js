import jwt from "jsonwebtoken";

export function signToken(userId) {
    return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

// Reads "Authorization: Bearer <token>" and sets req.userId from the verified token.
// No (or a bad) token leaves req.userId undefined, so public routes still work.
export function authenticate(req, res, next) {
    const [scheme, token] = (req.header("authorization") || "").split(" ");
    try {
        req.userId = scheme === "Bearer" ? jwt.verify(token, process.env.JWT_SECRET).sub : undefined;
    } catch {
        req.userId = undefined;
    }
    next();
}

export function requireAuth(req, res, next) {
    if (!req.userId) {
        return res.status(401).json({ error: "Authentication required." });
    }
    next();
}
