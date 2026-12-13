import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
// import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png";
import "./HouseholdDashboard.css";
import axios from "axios";
import Header from '../../components/Header';
import { getCurrentUser, saveCurrentUser } from "../login/authApi";

const HouseholdDashboard = () => {
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const currentUser = getCurrentUser();
  const householdId = currentUser?.householdId;

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        const response = await axios.get(`/api/households/${getCurrentUser()?.householdId}/members`)
        setMembers(response.data);
      } catch (error) {
        console.error("Error fetching members:", error);
      }
    };

    fetchMembers();
  }, [householdId]);

  const [household, setHousehold] = useState(null);

  useEffect(() => {
    if (!householdId) return;
    axios
      .get(`/api/households/${householdId}`)
      .then((response) => setHousehold(response.data))
      .catch((error) => console.error("Error fetching household:", error));
  }, [householdId]);



  const [copied, setCopied] = useState(false);

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(household.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Could not copy invite code:", error);
    }
  };

  const [balance, setBalance] = useState(null);
  const [protocols, setProtocols] = useState([]);

  useEffect(() => {
    const fetchProtocols = async () => {
      if (!householdId) {
        setProtocols([]);
        return;
      }

      try {
        const response = await axios.get(`/api/protocols?household_id=${householdId}`);
        setProtocols(response.data);
      } catch (error) {
        console.error("Error fetching protocols:", error);
      }
    };

    fetchProtocols();
  }, [householdId]);

  const memberId = currentUser?.id;
  const [assetCount, setAssetCount] = useState(null);

  useEffect(() => {
    if (!householdId || !memberId) return;

    axios
      .get(`/api/households/${householdId}/assets`, { params: { memberId } })
      .then((response) => setAssetCount(response.data.length))
      .catch((error) => console.error("Error fetching asset count:", error));
  }, [householdId, memberId]);

  const getAssetOwnerId = (asset) => 
    asset.owner_id !== undefined ? asset.owner_id : (asset.paid_by ?? null);
    
  const [showMoveOutModal, setShowMoveOutModal] = useState(false);
  const [householdAssets, setHouseholdAssets] = useState([]);
  const [selectedAssetIds, setSelectedAssetIds] = useState([]);
  const [moveOutError, setMoveOutError] = useState("");
  const [moveOutLoading, setMoveOutLoading] = useState(false);
  const [finalBuyoutAmount, setFinalBuyoutAmount] = useState(null);
    
  const openMoveOutModal = async () => {
    if (!currentUser || !currentUser.householdId) {
      setMoveOutError("Please log in and select a household first.");
      setShowMoveOutModal(true);
      return;
    }
    
    setMoveOutError("");
    setShowMoveOutModal(true);
    setMoveOutLoading(true);
    
    try {
      const response = await axios.get(`/api/households/${currentUser.householdId}/assets`,
          { params: { memberId: currentUser.id } },
      );
      const assets = response.data || [];
      setHouseholdAssets(assets);
      // removed feature which preselects items
      setSelectedAssetIds([]);
      } catch (error) {
        console.error("Error loading household assets:", error);
        setMoveOutError(
          error.response?.data?.error || "Could not load household assets.",
      );
      } finally {
        setMoveOutLoading(false);
      }
    };
    
    const toggleAssetSelection = (assetId) => {
      setSelectedAssetIds((prev) =>
        prev.includes(assetId)
          ? prev.filter((id) => id !== assetId)
          : [...prev, assetId],
      );
    };
    
    const handleMoveOutSubmit = async (e) => {
      e.preventDefault();
      if (!currentUser || !currentUser.householdId) return;
    
      setMoveOutError("");
      setMoveOutLoading(true);
    
      try {
        const response = await axios.post(
          `/api/households/${currentUser.householdId}/move-out`,
          {
            memberId: currentUser.id,
            keptItemIds: selectedAssetIds,
          },
        );
        const updatedUser ={
          ...currentUser,
          householdIds: Array.isArray(currentUser.householdIds)
            ? currentUser.householdIds.filter(
              (id) => id !== currentUser.householdId,
            )
            : [],
        };
        delete updatedUser.householdId;
        saveCurrentUser(updatedUser);

        setFinalBuyoutAmount(response.data.finalAmount);
        setShowMoveOutModal(false);
      } catch (error) {
        console.error("Error completing move-out protocol:", error);
        setMoveOutError(
          error.response?.data?.error || "Failed to submit move-out protocol.",
        );
      } finally {
        setMoveOutLoading(false);
      }
    };

  const pendingCount = protocols.filter((p) => p.status === "pending").length;
  const approvedCount = protocols.filter((p) => p.status === "approved").length;
    
  useEffect(() => {
    const fetchBalance = async () => {
      if (!currentUser) return;

      try {
        const response = await axios.get(
          `/api/households/${currentUser.householdId}/members/${currentUser.id}/balance`,
        );
        setBalance(response.data.owes);
      } catch (error) {
        console.error("Error fetching balance:", error);
      }
    };

    fetchBalance();
  }, []);

  return (
    <div className="mainContainer">
      <Header page_title="Household Dashboard" backTo="/home" />
      
      <div className="sectionContainer householdBanner">
        <p className="householdLabel">YOUR HOUSEHOLD</p>
        <div className="householdInfoRow">
          <h2 className="householdName">{household?.name || "Loading..."}</h2>
          <div className="inviteCodeGroup">
            {household?.invite_code && (
              <span className="inviteCodeChip">{household.invite_code}</span>
            )}
            <button
              type="button"
              className="primaryButton inviteCopyButton"
              onClick={handleCopyInviteCode}
              disabled={!household?.invite_code}
              aria-label="Copy invite code"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>
      </div>
        <div className="sectionContainer">
          <h2 className="sectionTitle">
            Members
          </h2>
          <div className="manageMembersSubheader">
            <p className="memberQuickInfo">Number of Members: {members.length}</p>
            <input
              type="text"
              className="textField"
              placeholder="search members"
            />
          </div>

          <div className="dashboardMembers">
            {members.length === 0 ? (
              <p className="dashboardEmpty">No members available.</p>
            ) : (
              members.map((member, index) => (
                <button
                  key={member.id || index}
                  type="button"
                  className="listRow"
                  onClick={() => console.log("Selected:", member.first_name || member)}
                >
                  {member.first_name || member}
                </button>
              ))
            )}
          </div>
          {members.length > 4 && (
          <p className="scrollMessage">Scroll down to see more</p>
          )}
          <button
                className="primaryButton dashboardButton"
                onClick={() => navigate("/manage-members")}
              >
              Manage Members
          </button>
        </div>

        <div className="sectionContainer">
          <h1 className="sectionTitle">Assets</h1>
          <div className="assetsList">
            <button
              className="primaryButton"
              onClick={() => navigate("/assets")}
            >
              View Assets Page
            </button>
            <button
              className="primaryButton"
              onClick={() => navigate("/assets/create")}
            >
              Quick Create Asset
            </button>
            <p className="assetQuickInfo">Number of Assets: {assetCount ?? "–"}</p>
          </div>
        </div>

        <div className="sectionContainer">
          <h1 className="sectionTitle">Expenses</h1>
          <div className="assetsList">
            <button
              className="primaryButton"
              onClick={() => navigate("/expenses")}>
              View Expenses Page
            </button>
            <button
              className="primaryButton"
              onClick={() => navigate("/settle")} >
              Settle Payment
            </button>
            <p className="fieldText">
              {balance === null
                ? "Log in to see your balance"
                : balance > 0
                  ? `You owe $${balance.toFixed(2)}`
                  : `You are owed $${Math.abs(balance).toFixed(2)}`}
            </p>
          </div>
        </div>

        <div className="sectionContainer">
          <h1 className="sectionTitle">Protocols</h1>
            <div className="assetsList">
              <button
                type="button"
                className="primaryButton"
                onClick={() => navigate("/protocols")}
              >
              View Protocols Page
              </button>
              <button
                type="button"
                className="primaryButton"
                onClick={openMoveOutModal}
              >
              Move Out Protocol
              </button>
              <p className="fieldText">
                {pendingCount} pending · {approvedCount} approved
              </p>
              {finalBuyoutAmount !== null && (
                <p className="fieldText">
                  {finalBuyoutAmount > 0
                    ? `Final buyout: You pay the household $${finalBuyoutAmount.toFixed(2)}`
                    : finalBuyoutAmount < 0
                      ? `Final buyout: Household pays you $${Math.abs(finalBuyoutAmount).toFixed(2)}`
                      : "Final buyout: $0.00"}
                </p>
              )}
            </div>
        </div>

        {showMoveOutModal && (
        <div
          className="moveOutOverlay"
          onClick={() => setShowMoveOutModal(false)}
        >
        <div
          className="moveOutModal"
          onClick={(e) => e.stopPropagation()}
          >
          <h2 className="sectionTitle">Move Out Protocol</h2>
          <p className="fieldText">
            Select the items you are keeping. Unselected items will remain with the
            household.
          </p>
    
          {moveOutError && <p className="moveOutError">{moveOutError}</p>}
    
          <form onSubmit={handleMoveOutSubmit}>
            {moveOutLoading ? (
              <p className="fieldText">Loading items...</p>
            ) : householdAssets.length === 0 ? (
              <p className="fieldText">No assets in this household.</p>
            ) : (
              <div className="moveOutList">
                 {householdAssets.map((asset) => {
                  const ownerId = getAssetOwnerId(asset);
                  const ownerMember =
                    ownerId !== null ? members.find((m) => m.id === ownerId) : null;
                  const ownersText =
                    asset.paidBy ||
                    (ownerMember
                      ? `${ownerMember.first_name} ${ownerMember.last_name}`.trim()
                      : "Shared");

                  return (
                    <label key={asset.id} className="moveOutItemRow">
                      <input
                        type="checkbox"
                        checked={selectedAssetIds.includes(asset.id)}
                        onChange={() => toggleAssetSelection(asset.id)}
                      />
                      <div className="moveOutItemInfo">
                        <span className="moveOutItemTitle">
                          {asset.asset_name} (${Number(asset.price).toFixed(2)})
                        </span>
                        <span className="moveOutItemOwners">Owner(s): {ownersText}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
    
            <div className="moveOutActions">
              <button
                type="button"
                className="primaryButton"
                onClick={() => setShowMoveOutModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="primaryButton"
                disabled={moveOutLoading}
              >
                Confirm Move Out
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </div>
  );
};

export default HouseholdDashboard;