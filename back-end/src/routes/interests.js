import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import User from "../models/User.js";
import { interestCatalog } from "../shared/interestCatalog.js";
import { serializePublicUser } from "../shared/serializers.js";
import { normalizeInterests } from "../shared/validation.js";

const router = Router();

router.get("/interests", (_req, res) => {
  res.json(interestCatalog);
});

router.post("/users/:userId/interests", requireAuth, async (req, res) => {
  const { id } = req.currentUser;
  if (req.params.userId !== id) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You can only update your own interests." },
    });
  }

  const { interests } = req.body ?? {};
  const normalizedInterests = normalizeInterests(interests);
  if (normalizedInterests === null) {
    return res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Interests must be an array of options from the interest catalog." },
    });
  }

  const user = await User.findByIdAndUpdate(
    id,
    { $set: { interests: normalizedInterests } },
    { returnDocument: "after", runValidators: true },
  );
  if (!user) {
    return res.status(404).json({ error: { code: "NOT_FOUND", message: "User not found." } });
  }
  return res.json(serializePublicUser(user));
});

export default router;
