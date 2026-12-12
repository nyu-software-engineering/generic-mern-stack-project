const express = require("express");
const fs = require("fs");
const { uploadImage } = require("./purchase_asset");
const { findAssetById, updateAsset, toAssetDto } = require("./assetService");
const {
  assetAccessValidators,
  updateAssetValidators,
} = require("../validators/assetValidators");
const members = require("../mock-data/members.json");
const router = express.Router();

const removeUpload = (req) => {
  if (req.file) fs.unlink(req.file.path, () => {});
};

const notFound = (req, res) => {
  removeUpload(req);
  return res.status(404).json({ status: "error", message: "Asset not found." });
};

const findAsset = async (req, res, next) => {
  const asset = await findAssetById(req.params.id);
  if (!asset) return notFound(req, res);
  req.asset = asset;
  next();
};

const requireHouseholdMember = (req, res, next) => {
  const memberId = Number(req.body?.memberId ?? req.query.memberId);
  const isMember = members.some(
    (m) => m.id === memberId && m.household_ids.includes(req.asset.householdId),
  );

  if (!isMember) {
    removeUpload(req);
    return res.status(403).json({
      status: "error",
      message: "Only members of this household can view or edit its assets.",
    });
  }
  next();
};

router.get(
  "/api/assets/:id",
  assetAccessValidators,
  findAsset,
  requireHouseholdMember,
  (req, res) => res.json(toAssetDto(req.asset)),
);

router.put(
  "/api/assets/:id",
  uploadImage,
  assetAccessValidators,
  findAsset,
  requireHouseholdMember,
  updateAssetValidators,
  async (req, res, next) => {
    try {
      const changes = {
        name: req.body.name,
        price: req.body.price,
        datePurchased: String(req.body.date).trim(),
        paidBy: req.paidByNames,
        description: req.body.description || "",
      };
      if (typeof req.body.value === "number") {
        changes.currentValue = req.body.value;
      }
      if (req.file) {
        changes.image = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
      }

      const asset = await updateAsset(req.params.id, changes);
      if (!asset) return notFound(req, res);

      res.json({ status: "success", asset });
    } catch (error) {
      removeUpload(req);
      next(error);
    }
  },
);

module.exports = router;
