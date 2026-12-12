const express = require("express");
const { body, param, validationResult } = require("express-validator");
const Asset = require("../models/Asset");
const Expense = require("../models/Expense");
const User = require("../models/User");
    
const YEARLY_DEPRECIATION_RATE = 0.12; // 12% per year (1% per month)
    
const roundCents = (amount) => Math.round(amount * 100) / 100;
    
const parsePurchaseDate = (dateStr) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(dateStr || "").trim());

    if (!match) return null;
    const month = Number(match[1]);
    const day = Number(match[2]);
    const year = Number(match[3]);
    return new Date(year, month - 1, day);
};
    
const monthsSincePurchase = (dateStr, asOfDate = new Date()) => {
    const purchaseDate = parsePurchaseDate(dateStr);
    if (!purchaseDate) return 0;
    
    let months = (asOfDate.getFullYear() - purchaseDate.getFullYear()) * 12 + (asOfDate.getMonth() - purchaseDate.getMonth());
    
    if (asOfDate.getDate() < purchaseDate.getDate()) {
        months -= 1;
    }
    return Math.max(0, months);
};
    
const calculateAssetCurrentValue = (asset, asOfDate = new Date()) => {
    const originalPrice = Number(asset.price) || 0;
    const customValue = asset.currentValue !== undefined ? asset.currentValue : asset.current_value;
    
    const hasCustomCurrentValue =
      customValue !== undefined &&
      customValue !== null &&
      Number(customValue) !== originalPrice;
    
    if (hasCustomCurrentValue) {
      return roundCents(Number(customValue));
  }
    
    const purchaseDate = asset.datePurchased ?? asset.date;
    const months = monthsSincePurchase(purchaseDate, asOfDate);
    const monthlyRate = YEARLY_DEPRECIATION_RATE / 12;
    const depreciated = originalPrice * Math.max(0, 1 - monthlyRate * months);
    return roundCents(depreciated);
};

const getHouseholdMembershipInfo = async (householdId, memberId) => {
  const usersInHousehold = await User.find(
    { householdIds: householdId },
    "memberId householdIds"
  ).lean();
    
  const isMember = usersInHousehold.some((u) => u.memberId === memberId);
    
  return {
    isMember,
    householdMemberCount: usersInHousehold.length,
  };
};

const calculateUnpaidBills = (unpaidExpenses, memberId, householdMemberCount) => {
  if (householdMemberCount <= 0) return 0;
    
  let total = 0;
  for (const expense of unpaidExpenses) {
    const splits = Array.isArray(expense.splits) ? expense.splits : [];
    const memberSplit = splits.find((s) => s.memberId === memberId);
    
    if (memberSplit) {
      total += Number(memberSplit.amount) || 0;
    } else {
      total += (Number(expense.amount) || 0) / householdMemberCount;
    }
  }
    
  return roundCents(total);
};

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: errors.array()[0].msg,
      errors: errors.array(),
    });
  }
  return next();
};

const validateMoveOut = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId and memberId must be numbers.")
    .toInt(),
  body("memberId")
    .isInt({ min: 1 })
    .withMessage("householdId and memberId must be numbers.")
    .toInt(),
  body("keptItemIds")
    .optional()
    .isArray()
    .withMessage("keptItemIds must be an array."),
  body("keptItemIds.*")
    .isMongoId()
    .withMessage("All keptItemIds must be valid item IDs."),
  handleValidationErrors,
];


const createMoveOutRouter = () => {
    const router = express.Router();
    
    router.post("/api/households/:householdId/move-out", validateMoveOut, async (req, res) => {
      try{
        const householdId = Number(req.params.householdId);
        const memberId = Number(req.body.memberId);
        const keptIds = [...new Set((req.body.keptItemIds || []).map(String))];
    
        const { isMember, householdMemberCount } = 
          await getHouseholdMembershipInfo(householdId, memberId);
    
        if (!isMember) {
          return res.status(403).json({
            error: "Only members of this household can complete move-out.",
          });
        }

        const householdAssets = await Asset.find({ householdId });
        const householdAssetMap = new Map(householdAssets.map((a) => [a._id.toString(), a]));

        for (const id of keptIds) {
          if (!householdAssetMap.has(id)) {
            const otherAsset = await Asset.findById(id);
            if (!otherAsset) {
              return res.status(404).json({
                error: `Asset ${id} was not found.`,
              });
            }
            return res.status(403).json({
              error: "You cannot select items from another household.",
            });
          }
        }
    
        const keptIdSet = new Set(keptIds);
        const remainingRoommateCount = Math.max(householdMemberCount - 1, 0);
    
        let keptItemsCost = 0;
        let leftItemsCredit = 0;
        const keptItems = [];
        const leftItems = [];
    
        for (const asset of householdAssets) {
          const assetId = asset._id.toString();
          const currentValue = calculateAssetCurrentValue(asset);
          const ownerId = asset.ownerId !== undefined ? asset.ownerId : asset.owner_id;
          const isOwnedByDepartingUser = ownerId === memberId;
          const assetName = asset.name ?? asset.asset_name;
    
          if (keptIdSet.has(assetId)) {
            const charge = isOwnedByDepartingUser ? 0 : currentValue;
            keptItemsCost += charge;
            keptItems.push({
              id: assetId,
              asset_name: assetName,
              currentValue,
              buyoutAmount: charge,
            });
          } else {
            const credit =
              isOwnedByDepartingUser && remainingRoommateCount > 0
                ? currentValue
                : 0;
            leftItemsCredit += credit;
            leftItems.push({
              id: assetId,
              asset_name: assetName,
              currentValue,
              creditAmount: credit,
              perRemainingRoommate:
                credit > 0 ? roundCents(credit / remainingRoommateCount) : 0,
            });
          }
        }
    
        const unpaidExpenses = await Expense.find({
          householdId,
          paidByMemberIds: { $ne: memberId },
        });
        const existingBalance = calculateUnpaidBills(
          unpaidExpenses,
          memberId,
          householdMemberCount
        );
    
        keptItemsCost = roundCents(keptItemsCost);
        leftItemsCredit = roundCents(leftItemsCredit);
        const finalAmount = roundCents(existingBalance + keptItemsCost - leftItemsCredit);
    
        // Apply database updates only after validation & calculations succeed
        if (keptIds.length > 0) {
          await Asset.deleteMany({ _id: { $in: keptIds }, householdId });
        }
    
        await Asset.updateMany(
          { householdId, ownerId: memberId, _id: { $nin: keptIds } },
          { $set: { ownerId: null } }
        );
    
        await Expense.updateMany(
          { householdId, paidByMemberIds: { $ne: memberId } },
          { $addToSet: { paidByMemberIds: memberId } }
        );
    
        await User.updateOne(
          { memberId },
          { $pull: { householdIds: householdId } }
        );
    
        return res.status(200).json({
          householdId,
          memberId,
          existingBalance,
          keptItemsCost,
          leftItemsCredit,
          finalAmount,
          keptItems,
          leftItems,
          removedFromHousehold: true,
        });
      } catch (err) {
        console.error("Error completing move-out protocol:", err);
        return res
          .status(500)
          .json({ error: "Failed to complete move-out protocol." });
      }
    }
  );
    
  return router;
};
    
module.exports = {
  createMoveOutRouter,
  calculateAssetCurrentValue,
  monthsSincePurchase,
};
