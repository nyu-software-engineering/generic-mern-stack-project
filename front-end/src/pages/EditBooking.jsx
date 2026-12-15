import "./EditSaved.css";
import { useState, useRef, useEffect } from "react";

function EditBooking(props) {
  const [checkInDraft, setCheckInDraft] = useState(props.checkIn || "");
  const [checkOutDraft, setCheckOutDraft] = useState(props.checkOut || "");
  const [checkInTimeDraft, setCheckInTimeDraft] = useState(
    props.checkInTime || "",
  );
  const [checkOutTimeDraft, setCheckOutTimeDraft] = useState(
    props.checkOutTime || "",
  );
  const [draft, setDraft] = useState(props.description);
  const [confirmationDraft, setConfirmationDraft] = useState(
    props.confirmationNumber || "",
  );
  const [priceDraft, setPriceDraft] = useState(props.pricePaid || "");
  const [roomDraft, setRoomDraft] = useState(props.roomType || "");
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const handleArchive = async () => {
    if (!window.confirm("Archive this booking?")) return;
    setArchiving(true);
    setArchiveError("");
    try {
      await props.onArchive();
    } catch {
      setArchiveError("Couldn't archive booking. Please try again.");
      setArchiving(false);
    }
  };

  const handleShare = async () => {
    try {
      const res = await fetch(`/api/bookings/${props.id}/share`, {
        method: "POST",
      });
      if (!res.ok) throw new Error();
      const { token } = await res.json();
      const url = `${window.location.origin}/shared/${token}`;

      if (navigator.share) {
        await navigator.share({ title: props.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        alert("Link copied!");
      }
    } catch {
      alert("Couldn't create share link.");
    }
  };

  return (
    <div className="edit-page-wrapper">
      <div id="edit-card-container">
        <article className="edit-card edit-booking-card">
          <div className="edit-booking-header">
            <button className="back-button" onClick={props.goBack}>
              Back
            </button>

            <div className="edit-menu" ref={menuRef}>
              <button
                className="edit-menu-toggle"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="true"
                aria-expanded={menuOpen}
                aria-label="Booking options"
              >
                ⋯
              </button>

              {menuOpen && (
                <ul className="edit-menu-list" role="menu">
                  <li>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setIsEditing(true);
                        setMenuOpen(false);
                      }}
                    >
                      Edit
                    </button>
                  </li>
                  <li>
                    <button
                      role="menuitem"
                      onClick={() => {
                        props.onToggleSaved();
                        setMenuOpen(false);
                      }}
                    >
                      {props.isSaved ? "Remove from Saved" : "Add to Saved"}
                    </button>
                  </li>
                  <li>
                    <button
                      role="menuitem"
                      onClick={handleArchive}
                      disabled={archiving}
                    >
                      Archive
                    </button>
                  </li>
                  <li>
                    <button
                      role="menuitem"
                      className="edit-menu-danger"
                      onClick={() => props.onDelete(props.id)}
                    >
                      Delete
                    </button>
                  </li>
                </ul>
              )}
            </div>
          </div>

          <div className="edit-card-info">
            <h3 className="edit-card-name">{props.name}</h3>
            <div className="edit-card-meta">
              {props.location && <span>{props.location}</span>}
            </div>
            <div>
              <label htmlFor="edit-confirmation">Confirmation #:</label>
              <input
                id="edit-confirmation"
                className="edit-date-input"
                type="text"
                disabled={!isEditing}
                value={confirmationDraft}
                onChange={(e) => setConfirmationDraft(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="edit-check-in">Check In:</label>
              <input
                className="edit-date-input"
                type="date"
                disabled={!isEditing}
                max={checkOutDraft || undefined}
                value={checkInDraft}
                onChange={(e) => setCheckInDraft(e.target.value)}
              />
              <input
                className="edit-date-input"
                type="time"
                disabled={!isEditing}
                value={checkInTimeDraft}
                onChange={(e) => setCheckInTimeDraft(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="edit-check-out">Check Out:</label>
              <input
                className="edit-date-input"
                type="date"
                disabled={!isEditing}
                min={checkInDraft || undefined}
                value={checkOutDraft}
                onChange={(e) => setCheckOutDraft(e.target.value)}
              />
              <input
                className="edit-date-input"
                type="time"
                disabled={!isEditing}
                value={checkOutTimeDraft}
                onChange={(e) => setCheckOutTimeDraft(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="edit-price">Price Paid: $</label>
              <input
                id="edit-price"
                className="edit-date-input"
                type="number"
                min="0"
                step="0.01"
                disabled={!isEditing}
                value={priceDraft}
                onChange={(e) => setPriceDraft(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="edit-room-type">Room Type:</label>
              <input
                id="edit-room-type"
                className="edit-date-input"
                type="text"
                placeholder="e.g. King Suite"
                disabled={!isEditing}
                value={roomDraft}
                onChange={(e) => setRoomDraft(e.target.value)}
              />
            </div>
            <label htmlFor="booking-notes">Notes</label>
            <textarea
              id="booking-notes"
              className="edit-card-textarea"
              disabled={!isEditing}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </div>
        </article>
      </div>

      {isEditing && (
        <div id="edit-card-actions-container">
          <button
            className="EditSaved-Btn"
            onClick={async () => {
              setSaveError("");
              if (checkInDraft || checkOutDraft) {
                if (
                     !checkInDraft ||
                      !checkOutDraft ||
                     checkOutDraft < checkInDraft
                    ){
                      setSaveError("Check-out date cannot be before check-in date.");
                      return;
                      }
                    }
              const saved = await props.onSave(
                props.id,
                draft,
                checkInDraft,
                checkOutDraft,
                checkInTimeDraft,
                checkOutTimeDraft,
                confirmationDraft,
                priceDraft,
                roomDraft,
              );
              if (saved) {
                setIsEditing(false);
              } else {
                setSaveError("Couldn't save changes. Please try again.");
              }
            }}
          >
            Save Changes
          </button>
        </div>
      )}

      {!isEditing && (
        <div id="edit-card-actions-container">
          <button className="EditSaved-Btn" onClick={handleShare}>
            {" "}
            Share Booking{" "}
          </button>
        </div>
      )}
      {saveError && <p role="alert">{saveError}</p>}
      {archiveError && <p role="alert">{archiveError}</p>}
    </div>
  );
}

export default EditBooking;
