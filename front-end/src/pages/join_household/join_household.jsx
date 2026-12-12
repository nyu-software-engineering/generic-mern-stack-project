import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import HeaderButtons from "../../components/HeaderButtons";
import HouseholdPreview from "../../components/HouseholdPreview";
import "./join_household.css";

const JoinHousehold = () => {
  const navigate = useNavigate();
  const [inviteCode, setInviteCode] = useState("");
  const [households, setHouseholds] = useState([]);
  const [message, setMessage] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [foundHousehold, setFoundHousehold] = useState(null);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [householdsRes, membersRes] = await Promise.all([
          axios.get("/api/households"),
          axios.get("/api/members"),
        ]);
        if (Array.isArray(householdsRes.data))
          setHouseholds(householdsRes.data);
        if (Array.isArray(membersRes.data)) setMembers(membersRes.data);
      } catch (err) {
        console.error("Could not fetch household data", err);
      }
    };
    fetchData();
  }, []);

  const handleSearch = async() => {
    setHasSearched(true);
    const code = inviteCode.trim();

    if (!code) {
    setMessage("Please enter an invite code.");
    setFoundHousehold(null);
    return;
    }
    try {
    const { data } = await axios.get(
      `/api/households/invite/${encodeURIComponent(code)}`,
    );
    setMessage("");
    setFoundHousehold(data.household);
  } catch (err) {
    setMessage("That invite code is not valid.");
    setFoundHousehold(null);
  }
  };
  const handleJoin = async () => {
  try {
    await axios.post("/api/households/join", { inviteCode: inviteCode.trim() });
    navigate("/home");
  } catch (err) {
    setMessage("Could not join this household. Please try again.");
  }
  };
  const memberCount = foundHousehold ? foundHousehold.member_count || 0 : 0;

  return (
    <div className="create-page-container">
      <HeaderButtons backTo="/home" />

      <main className="form-main-container">
        <form
          className="household-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          noValidate>
            <h1>Join Household</h1>
            <div className="form-group">
              <label htmlFor="inviteCode">Invite Code</label>
              <input
                id="inviteCode"
                type="text"
                className="joinHouseholdInput"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="e.g. K7Q2M2"
                maxLength={6}
              />
              {message && <p className="errorText">{message}</p>}
            </div>
            <button className="submit-button" type="submit">
            Search Invite Code
          </button>
        </form>

        <HouseholdPreview
          household={foundHousehold}
          memberCount={memberCount}
          hasSearched={hasSearched}
          onJoin={handleJoin}
        />
      
      </main>

  </div>

  );
};
export default JoinHousehold;
