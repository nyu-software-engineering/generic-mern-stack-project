import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../login/authApi";
import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png";
import "./Protocols.css";
import axios from "axios";

const Protocols = () => {
  const navigate = useNavigate();
  const [protocols, setProtocols] = useState([]);
  const [selectedProtocol, setSelectedProtocol] = useState(null);
  const [optionsProtocol, setOptionsProtocol] = useState(null);

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id !== undefined ? String(currentUser.id) : "";
  const currentUserName = currentUser
    ? `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim()
    : "";
  const householdId = currentUser?.householdId;

  useEffect(() => {
    if (!householdId) {
      return;
    }
    axios(`/api/protocols?household_id=${householdId}`)
      .then((response) => {
          console.log("API Response:", response.data);
          setProtocols(response.data);
      })
      .catch((err) => {
          console.error("Error getting protocols:", err);
      });
  }, [householdId]);

  const visibleProtocols = householdId ? protocols : [];
  const pending = visibleProtocols.filter((p) => p.status === "pending");
  const approved = visibleProtocols.filter((p) => p.status === "approved");

  const handleApprove = (id) => {
    if (!currentUserId) {
      alert("Please log in to approve protocols.");
      return;
    }

    axios
      .post(`/api/protocols/${id}/approve`, {
        approved_by: currentUserId,
      })
      .then((response) => {
        console.log("Approved protocol:", response.data);
        setProtocols(
          protocols.map((protocol) =>
            protocol.id === id ? response.data : protocol
          )
        );
      })
      .catch((err) => {
        console.error("Error approving protocol:", err);
          const message =
            err.response?.data?.error || "Failed to approve protocol.";
          alert(message);
      });
  };

  const handleDisapprove = (id) => {
    if (!currentUserId) {
      alert("Please log in to disapprove protocols.");
      return;
    }
  
    axios
      .delete(`/api/protocols/${id}`, {
        data: { user_id: currentUserId },
      })
      .then(() => {
        setProtocols(protocols.filter((protocol) => protocol.id !== id));
        setOptionsProtocol(null);
      })
      .catch((err) => {
        console.error("Error disapproving protocol:", err);
        const message =
          err.response?.data?.error || "Failed to disapprove protocol.";
        alert(message);
      });
  };




  return (
    <div className="protocolsContainer">
      <header className="protocolsHeader">
        <img
          src={SplitLeaseLogo}
          alt="SplitLease logo"
          className="protocolsLogo"
          onClick={() => navigate("/home")}
        />
        <button
          type="button"
          className="protocolsBack"
          onClick={() => navigate("/household")}
        >
          Back
        </button>
      </header>

      <section className="protocolsBanner">
        <h1 className="protocolsTitle">Protocols</h1>
        <p className="protocolsCount">
          {visibleProtocols.length} protocols · {approved.length} approved ·{" "}
          {pending.length} pending
        </p>
        <button
          type="button"
          className="protocolsPrimary"
          onClick={() => navigate("/new_protocol")}
        >
          Propose New Protocol
        </button>
      </section>

      <section className="protocolsCard">
        <h2 className="protocolsSectionTitle">Pending Protocols</h2>
        {pending.length === 0 ? (
          <p className="protocolsEmpty">No protocols waiting for approval.</p>
        ) : (
        <ul className="protocolsList">
          {pending.map((p) => { 
          
          const isProposer =
            Boolean(currentUserId) &&
            (p.proposed_by_id === currentUserId ||
              p.approved_by?.[0] === currentUserId ||
              (currentUserName && p.proposed_by === currentUserName));

          const alreadyApproved =
            isProposer ||
            (Boolean(currentUserId) &&
              Array.isArray(p.approved_by) &&
              p.approved_by.includes(currentUserId));

            return (
              <li key={p.id} className="protocolsRow">
                <div className="protocolsInfo">
                  <span className="protocolsName">{p.protocol_name}</span>
                  <span className="protocolsMeta">
                    Proposed by {p.proposed_by} · {p.approvals}/{p.member_count} approved
                  </span>
                </div>
                <div className="protocolsActions">
                  <button
                    type="button"
                    className="protocolsSecondary"
                    onClick={() => setOptionsProtocol(p)}
                  >
                    Option
                  </button>
                  {!isProposer && (
                    <button
                      type="button"
                      className="protocolsApprove"
                      onClick={() => handleApprove(p.id)}
                      disabled={alreadyApproved}
                    >
                      {alreadyApproved ? "Approved" : "Approve"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        )}
      </section>

      <section className="protocolsCard">
        <h2 className="protocolsSectionTitle">Household Protocols</h2>
        {approved.length === 0 ? (
          <p className="protocolsEmpty">No approved protocols yet.</p>
        ) : (
        <ul className="protocolsList">
          {approved.map((p) => (
            <li key={p.id} className="protocolsRow">
              <div className="protocolsInfo">
                <span className="protocolsName">{p.protocol_name}</span>
                <span className="protocolsMeta">
                  Proposed by {p.proposed_by} · Approved by everyone
                </span>
              </div>
              <div className="protocolsActions">
                <button
                  type="button"
                  className="protocolsSecondary"
                  onClick={() => setOptionsProtocol(p)}
                >
                  Option
                </button>
              </div>
            </li>
          ))}
        </ul>
        )}

      </section>
      {optionsProtocol && (
        <div
          className="protocolsModalOverlay"
          onClick={() => setOptionsProtocol(null)}
        >
          <div
            className="protocolsModal"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="protocolsSectionTitle">
              {optionsProtocol.protocol_name}
            </h2>
            <div className="protocolsModalActions">
              <button
                type="button"
                className="protocolsPrimary"
                onClick={() => {
                  setSelectedProtocol(optionsProtocol);
                  setOptionsProtocol(null);
                }}
              >
                View
              </button>
              <button
                type="button"
                className="protocolsDisapprove"
                onClick={() => handleDisapprove(optionsProtocol.id)}
              >
                Disapprove
              </button>
              <button
                type="button"
                className="protocolsSecondary"
                onClick={() => setOptionsProtocol(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
        {selectedProtocol && (
              <div className="protocolsModalOverlay" onClick={() => setSelectedProtocol(null)}>
                <div className="protocolsModal" onClick={(e) => e.stopPropagation()}>
                  <h2 className="protocolsSectionTitle">{selectedProtocol.protocol_name}</h2>
                  <p
                  className="protocolsDescription">{selectedProtocol.protocol_description}</p>
                  <button
                    type="button"
                    className="protocolsPrimary"
                    onClick={() => setSelectedProtocol(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
    </div>
  );
};

export default Protocols;
