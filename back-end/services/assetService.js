const Asset = require("../models/Asset");

const toAssetDto = (asset) => ({
  id: asset._id.toString(),
  asset_name: asset.name,
  description: asset.description,
  price: asset.price,
  current_value: asset.currentValue,
  date: asset.datePurchased,
  paidBy: asset.paidBy.join(", "),
  household_id: asset.householdId,
  owner_id: asset.ownerId,
  image: asset.image,
});

const createAsset = async (data, AssetModel = Asset) => {
  const saved = await AssetModel.create(data);
  return toAssetDto(saved);
};

const listHouseholdAssets = async (householdId, AssetModel = Asset) => {
  const assets = await AssetModel.find({ householdId }).sort({ createdAt: -1 });
  return assets.map(toAssetDto);
};

const findAssetById = (id, AssetModel = Asset) => AssetModel.findById(id);

const updateAsset = async (id, changes, AssetModel = Asset) => {
  const updated = await AssetModel.findByIdAndUpdate(id, changes, {
    returnDocument: "after",
    runValidators: true,
  });
  return updated ? toAssetDto(updated) : null;
};

const deleteAssetById = async (id, AssetModel = Asset) => {
  const deleted = await AssetModel.findByIdAndDelete(id);
  return deleted ? toAssetDto(deleted) : null;
};

module.exports = { createAsset, listHouseholdAssets, findAssetById, updateAsset, deleteAssetById, toAssetDto };
