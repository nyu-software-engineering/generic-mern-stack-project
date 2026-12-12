const express = require("express");
const { findAssetById, deleteAssetById } = require("./assetService");
const { assetAccessValidators } = require("../validators/assetValidators");
const members = require("../mock-data/members.json");

const router = express.Router();

router.delete("/api/assets/:id", assetAccessValidators, async (req, res) => {
  const asset = await findAssetById(req.params.id);
  if (!asset) {
    return res
      .status(404)
      .json({ status: "error", message: "Asset not found." });
  }

  const memberId = req.body.memberId;
  const isMember = members.some(
    (m) => m.id === memberId && m.household_ids.includes(asset.householdId),
  );
  if (!isMember) {
    return res.status(403).json({
      status: "error",
      message: "Only members of this household can delete its items.",
    });
  }

  await deleteAssetById(req.params.id);
  res.json({ status: "success", deletedId: req.params.id });
});

module.exports = router;
