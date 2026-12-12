import React, { useState, useEffect } from "react";
import axios from "axios";
import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png";
import { useNavigate } from "react-router-dom";
import "./UserHomePage.css";
import { getCurrentUser, saveCurrentUser } from "../login/authApi";
import HeaderHome from "../../components/HeaderHome";

function UserHomePage() {
  const userName = getCurrentUser()?.firstName || "";
  const navigate = useNavigate();

  const [households, setHouseholds] = useState([]);
  const [balance, setBalance] = useState(null);

  useEffect(() => {
    const fetchHouseholds = async () => {
      try {
        const response = await axios.get("/api/my-households");
        setHouseholds(response.data);
      } catch (error) {
        console.error("Error fetching households:", error);
      }
    };
    const fetchBalance = async () => {
      try {
        const response = await axios.get("/api/me/balance");
        setBalance(response.data.owes);
      } catch (error) {
        console.error("Error fetching balance:", error);
      }
    };

    fetchHouseholds();
    fetchBalance();
  }, []);

  return (
    <div className="mainContainer">
      <HeaderHome user={userName} />


      <div className="sectionContainer">
        <p className="sectionTitle">My Balance</p>
          {balance === null ? (
            <p className="householdEmpty">Loading balance...</p>
          ) : balance > 0 ? (
            <p className="balanceOwe">You owe ${balance.toFixed(2)}</p>
          ) : balance < 0 ? (
            <p className="balanceOwed">You are owed ${Math.abs(balance).toFixed(2)}</p>
          ) : (
            <p className="balanceSettled">You're all settled up</p>
          )}
      </div>

      <div className="sectionContainer">
        <p className="sectionTitle">My Households</p>
        <input
          type="text"
          className="textField"
          placeholder="Search households"
        />

        <div className="householdList">
          {households.length === 0 ? (
            <p className="householdEmpty">No households available.</p>
          ) : (
            households.map((household, index) => (
              <button
                key={household.householdId || index}
                type="button"
                className="listRow"
                onClick={() => {
                  saveCurrentUser({
                    ...getCurrentUser(),
                    householdId: household.householdId,
                  });
                  navigate("/household");
                }}
              >
                {household.household_name || household.name || household}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="sectionContainer homeActions">
        <button
          className="primaryButton"
          type="button"
          onClick={() => navigate("/create")}
        >
          Create Household
        </button>
        <button
          className="primaryButton"
          type="button"
          onClick={() => navigate("/join-household")}
        >
          Join Household
        </button>
      </div>
    </div>
  );
}

export default UserHomePage;
