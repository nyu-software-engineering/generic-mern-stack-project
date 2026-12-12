const express = require("express");
const morgan = require("morgan");
const axios = require("axios");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const router = express.Router();
const {
  createAssetValidators,
  listAssetValidators,
} = require("../validators/assetValidators");
const { createAsset, listHouseholdAssets } = require("./assetService");

const householdMembers = require("./householdMembers");

const dotenv = require("dotenv");
dotenv.config({ quiet: true });

router.use(morgan("dev"));
router.use(express.json());
router.use(express.urlencoded({ extended: true }));

router.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && origin.startsWith("http://localhost:")) {
    res.header("Access-Control-Allow-Origin", origin);
  }
  res.header("Access-Control-Allow-Headers", "Content-Type");
  res.header("Access-Control-Allow-Methods", "GET, POST", "PUT");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const uploadDir = path.join(__dirname, "..", "public", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });
router.use("/uploads", express.static(uploadDir));

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(
      null,
      `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`,
    );
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      req.imageError = "The picture must be an image file (e.g. .jpg or .png).";
      cb(null, false);
    }
  },
});

const uploadImage = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      req.imageError =
        err.code === "LIMIT_FILE_SIZE"
          ? "The picture must be 5 MB or smaller."
          : "The picture could not be uploaded.";
    }
    next();
  });
};

let members = null;

// const loadMembers = async () => {
//   const response = await axios.get(
//     `${process.env.API_MEMBERS_URL}?key=${process.env.API_SECRET_KEY}`,
//   );
//   members = response.data.map((m) => ({
//     id: m.id,
//     first_name: m.first_name,
//     last_name: m.last_name,
//     household_id: m.household_id,
//   }));
//   return members;
// };
const localMembers = require("../mock-data/members.json");
const loadMembers = async () => {
  members = localMembers.map((m) => ({
    id: m.id,
    first_name: m.first_name,
    last_name: m.last_name,
    email: m.email,
    routing_num: m.routing_num,
    household_ids: m.household_ids,
  }));
  return members;
};

const getMembers = async () => members || loadMembers();

loadMembers().catch((err) =>
  console.error("Error getting members (will retry):", err.message),
);

router.get("/api/members", async (req, res) => {
  try {
    res.json(await getMembers());
  } catch (err) {
    console.error("Error getting members:", err.message);
    res.status(503).json({ status: "error", message: "Members unavailable." });
  }
});

const addedAssets = [];
const localAssets = require("../mock-data/assets.json");
const getAssets = () => [...addedAssets, ...localAssets];

const removeAsset = (id) => {
  for (const list of [addedAssets, localAssets]) {
    const index = list.findIndex((a) => a.id === id);
    if (index !== -1) {
      list.splice(index, 1);
      return true;
    }
  }
  return false;
};

router.get("/api/assets", (req, res) => {
  res.json(getAssets());
});

router.get(
  "/api/households/:householdId/assets",
  listAssetValidators,
  async (req, res) => {
    const householdId = Number(req.params.householdId);
    const memberId = Number(req.query.memberId);

    // const allMembers = await getMembers();
    const isMember = await householdMembers.isHouseholdMember(
      memberId,
      householdId,
    );

    if (!isMember) {
      return res
        .status(403)
        .json({ error: "Only members of this household can view its items" });
    }

    const assets = await listHouseholdAssets(householdId);
    return res.json(assets);
  },
);

router.post(
  "/api/assets",
  uploadImage,
  createAssetValidators,
  async (req, res, next) => {
    try {
      const asset = await createAsset({
        householdId: req.body.householdId,
        name: req.body.name,
        description: req.body.description || "",
        price: req.body.price,
        datePurchased: String(req.body.date).trim(),
        paidBy: req.paidByNames,
        ownerId: Number(req.body.ownerId) || null,
        image: req.file
          ? `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
          : null,
      });
      res.status(201).json({ status: "success", asset });
    } catch (error) {
      if (req.file) fs.unlink(req.file.path, () => {});
      next(error);
    }
  },
);

module.exports = { router, getAssets, removeAsset, uploadImage };
