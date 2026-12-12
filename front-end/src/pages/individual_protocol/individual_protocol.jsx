import { useState, useEffect } from "react";
import axios from "axios";
import "./individual_protocol.css";
import { useNavigate } from "react-router-dom";
import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png";
import { getCurrentUser } from "../login/authApi";

const IndividualProtocol = () => {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const householdId = currentUser?.householdId;

  const [protocol, setProtocol] = useState(null);
  const [members, setMembers] = useState([]);
  
  useEffect(() => {
    if (!householdId) {
      return;
    }
    axios
      .get(`/api/protocols?household_id=${householdId}`)
      .then((response) => {
        setProtocol(response.data?.[0] || null);
      })
      .catch((err) => {
        console.error("Error fetching protocol:", err);
      });
  }, [householdId]);

  useEffect(() => {
    axios
    .get("/api/members")
    .then((response) => {
      setMembers(response.data || []);
    })
    .catch((err) => {
      console.error("Error fetching members:", err);
    });
  }, []);

  const householdMembers = householdId
    ? members.filter(
        (m) =>
          Array.isArray(m.household_ids) &&
          m.household_ids.includes(Number(householdId))
      )
    : [];
    
  const approvedBy = Array.isArray(protocol?.approved_by)
    ? protocol.approved_by
    : [];
  const protocolStatus = protocol?.status === "approved" ? "Approved" : "Pending";

  return (
    <div className="protocolContainer">
      <header className="protocolHeader">
        <div className="protocolHeaderTop">
          <img
            src={SplitLeaseLogo}
            alt="SplitLease Logo"
            className="protocolLogo"
            onClick={() => navigate("/home")}
          />
          <button
            type="button"
            className="backButton"
            onClick={() => navigate("/protocols")}
          >
            Back
          </button>
        </div>

        <h1 className="protocolTitle">{protocol ? protocol.protocol_name : "No protocols found"}</h1>

        {protocol && (
          <div className="protocolInfo">
            <p>
              Status of Protocol: {protocolStatus} <br />
              Proposed by: {protocol.proposed_by}
            </p>
          </div>
          )}
        </header>

      { protocol && (
      <main className="protocolBody">
        <section className="descriptionSection">
          <div className="sectionHeaderRow">
            <h2 className="sectionTitle">Description</h2>
            <button type="button" className="editButton">
              Edit/Request Edit
            </button>
          </div>
          <div className="descriptionBox">
            <p className="overallDescription">
              {protocol.protocol_description}
            </p>
          </div>
        </section>

        <section className="membersSection">
          <h2 className="sectionTitle">Members and status</h2>
          <div className="membersList">
            {householdMembers.map((member) => (
              <div className="memberRow" key={member.id}>
                <div className="memberName">
                  {member.first_name} {member.last_name}
                </div>
                <div className="memberStatus">
                  {approvedBy.includes(String(member.id))
                      ? "Approved"
                      : "Pending"}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="responseSection">
          <h2 className="sectionTitle">Your response</h2>
          <p className="responsePrompt">
            Do you agree with this protocol? If not, tell your roommates which
            term you disagree with and why.
          </p>
          <textarea
            className="statusInput"
            placeholder="Agree, or explain your concerns (e.g. Term #4)"
          />
          <button
            type="button"
            className="submitButton"
            onClick={() => navigate("/protocols")}
          >
            Submit Response
          </button>
        </section>
      </main>
      )}
    </div>
  );
};

export default IndividualProtocol;
