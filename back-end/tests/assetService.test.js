const { expect } = require("chai");
const sinon = require("sinon");

const {
  createAsset,
  listHouseholdAssets,
  toAssetDto,
} = require("../services/assetService");

// a saved asset as mongoose would return it
const savedAsset = (overrides = {}) => ({
  _id: "665f1f77bcf86cd799439011",
  householdId: 1,
  name: "Desk Lamp",
  description: "",
  price: 25.5,
  currentValue: null,
  datePurchased: "01/15/2024",
  paidBy: ["Demo User", "Jane Doe"],
  ownerId: null,
  image: null,
  ...overrides,
});

describe("assetService", () => {
  describe("toAssetDto", () => {
    it("converts a saved asset into the fields the front end uses", () => {
      expect(toAssetDto(savedAsset())).to.deep.equal({
        id: "665f1f77bcf86cd799439011",
        asset_name: "Desk Lamp",
        description: "",
        price: 25.5,
        current_value: null,
        date: "01/15/2024",
        paidBy: "Demo User, Jane Doe",
        household_id: 1,
        owner_id: null,
        image: null,
      });
    });
  });

  describe("createAsset", () => {
    it("saves the asset to the database and returns it", async () => {
      const data = {
        householdId: 1,
        name: "Desk Lamp",
        description: "",
        price: 25.5,
        datePurchased: "01/15/2024",
        paidBy: ["Demo User", "Jane Doe"],
        ownerId: null,
        image: null,
      };
      const AssetModel = {
        create: sinon.stub().resolves(savedAsset()),
      };

      const result = await createAsset(data, AssetModel);

      sinon.assert.calledOnceWithExactly(AssetModel.create, data);
      expect(result.id).to.equal("665f1f77bcf86cd799439011");
      expect(result.asset_name).to.equal("Desk Lamp");
      expect(result.paidBy).to.equal("Demo User, Jane Doe");
    });

    it("passes database errors on to the caller", async () => {
      const AssetModel = {
        create: sinon.stub().rejects(new Error("Atlas is down")),
      };

      let caught;
      try {
        await createAsset({ name: "Desk Lamp" }, AssetModel);
      } catch (error) {
        caught = error;
      }

      expect(caught).to.be.an("error");
      expect(caught.message).to.equal("Atlas is down");
    });
  });

  describe("listHouseholdAssets", () => {
    it("finds the household's assets, newest first, in the front-end format", async () => {
      const sort = sinon.stub().resolves([
        savedAsset({ _id: "a1", name: "Lamp", paidBy: ["Jane Doe"] }),
      ]);
      const AssetModel = { find: sinon.stub().returns({ sort }) };

      const result = await listHouseholdAssets(1, AssetModel);

      sinon.assert.calledOnceWithExactly(AssetModel.find, { householdId: 1 });
      sinon.assert.calledOnceWithExactly(sort, { createdAt: -1 });
      expect(result).to.have.length(1);
      expect(result[0]).to.include({
        id: "a1",
        asset_name: "Lamp",
        paidBy: "Jane Doe",
        household_id: 1,
      });
    });

    it("returns an empty list when the household has no saved assets", async () => {
      const AssetModel = {
        find: sinon.stub().returns({ sort: sinon.stub().resolves([]) }),
      };

      const result = await listHouseholdAssets(3, AssetModel);

      expect(result).to.deep.equal([]);
    });
  });
});