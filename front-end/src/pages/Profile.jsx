import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCurBookings } from "../shared_content/SavedCurrentBookings";
import "./Profile.css";

function Profile() {
  const navigate = useNavigate();
  const { loadBookings } = useCurBookings();

  const [user, setUser] = useState(null);
  const [stays, setStays] = useState([]);
  const [selectedYear, setSelectedYear] = useState("All");
  const [filterText, setFilterText] = useState("");
  const [staysError, setStaysError] = useState("");
  const [removeError, setRemoveError] = useState("");
  const [removingStay, setRemovingStay] = useState(null);
  const [ratingError, setRatingError] = useState("");
  const [ratingStay, setRatingStay] = useState(null);

  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => setUser(data.user))
      .catch(() => navigate("/signin"));

    fetch("/api/profile/stays", { credentials: "include" })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Server error ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        setStays(data);
        loadBookings();
      })
      .catch((error) => setStaysError(error.message));
  }, [navigate, loadBookings]);

  function handleExport() {
    const data = stays.map(({ hotel, city, date, description }) => ({
      hotel,
      city,
      date,
      description,
    }));
    const file = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "archived-stays.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function removeStay(id) {
    if (!window.confirm("Remove this stay from your history?")) return;
    setRemovingStay(id);
    setRemoveError("");

    try {
      const response = await fetch(
        `/api/profile/stays/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );

      if (!response.ok)
        throw new Error("Couldn't remove stay. Please try again.");

      setStays((items) => items.filter((stay) => stay.id !== id));
    } catch (error) {
      setRemoveError(error.message);
    } finally {
      setRemovingStay(null);
    }
  }

  async function updateRating(id, rating) {
    setRatingError("");
    setRatingStay(id);

    try {
      const response = await fetch(
        `/api/profile/stays/${encodeURIComponent(id)}/rating`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating }),
        },
      );

      if (!response.ok) {
        throw new Error("Couldn't save rating.");
      }

      const updated = await response.json();

      setStays((items) =>
        items.map((stay) =>
          stay.id === id ? { ...stay, rating: updated.rating } : stay,
        ),
      );
    } catch (error) {
      setRatingError(error.message);
    } finally {
      setRatingStay(null);
    }
  }

  function clearPasswords() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  function handleEdit() {
    setUsername(user.username);
    setEmail(user.email);
    clearPasswords();
    setProfileError("");
    setProfileSuccess("");
    setEditing(true);
  }

  function handleCancel() {
    clearPasswords();
    setProfileError("");
    setEditing(false);
  }

  async function handleSave(event) {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    if (!username.trim() || !email.trim()) {
      setProfileError("Username and email are required.");
      return;
    }

    if (!currentPassword) {
      setProfileError("Current password is required.");
      return;
    }

    if (newPassword && newPassword.length < 8) {
      setProfileError("New password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setProfileError("New passwords do not match.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          currentPassword,
          ...(newPassword ? { newPassword } : {}),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not update profile.");
      }

      setUser(data.user);
      setEditing(false);
      clearPasswords();
      setProfileSuccess("Profile updated successfully.");
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });

    navigate("/signin", { replace: true });
  }

  const years = [...new Set(stays.map((stay) => stay.date.slice(0, 4)))].sort(
    (a, b) => b - a,
  );

  const yearStays = stays
    .filter(
      (stay) => selectedYear === "All" || stay.date.startsWith(selectedYear),
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const visibleStays = yearStays.filter((stay) =>
    [stay.hotel, stay.city]
      .join(" ")
      .toLowerCase()
      .includes(filterText.trim().toLowerCase()),
  );

  const locationsVisited = new Set(
    yearStays.map((stay) => stay.city?.trim().toLowerCase()).filter(Boolean),
  ).size;

  const nightsStayed = yearStays.reduce((total, stay) => {
    const nights =
      (Date.parse(stay.checkOut) - Date.parse(stay.checkIn)) / 86400000;

    return total + (Number.isFinite(nights) && nights > 0 ? nights : 0);
  }, 0);

  const ratedStays = yearStays.filter((stay) => stay.rating != null);

  const averageRating = ratedStays.length
    ? (
        ratedStays.reduce((total, stay) => total + stay.rating, 0) /
        ratedStays.length
      ).toFixed(1)
    : "Not rated";

  return (
    <div className="profile">
      <header className="profile-header">
        <h2 className="profile-title">My Profile</h2>

        {!editing ? (
          <>
            <div className="profile-identity">
              <div className="profile-avatar">
                {user?.username?.charAt(0).toUpperCase() || "?"}
              </div>

              <div className="profile-user-info">
                <h3>{user?.username}</h3>
                <p>{user?.email}</p>
              </div>
            </div>

            <button
              type="button"
              className="edit-profile-button"
              onClick={handleEdit}
              disabled={!user}
            >
              Edit Profile
            </button>
          </>
        ) : (
          <form className="profile-edit-form" onSubmit={handleSave}>
            <label htmlFor="profile-username">Username</label>
            <input
              id="profile-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={saving}
              required
            />

            <label htmlFor="profile-email">Email</label>
            <input
              id="profile-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={saving}
              required
            />

            <label htmlFor="current-password">Current Password</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={saving}
              required
            />

            <label htmlFor="new-password">New Password (Optional)</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              placeholder="Leave blank to keep current password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={saving}
            />

            <label htmlFor="confirm-password">Confirm New Password</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={saving}
            />

            {profileError && (
              <p className="profile-error" role="alert">
                {profileError}
              </p>
            )}

            <div className="profile-edit-actions">
              <button
                type="submit"
                className="profile-save-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>

              <button
                type="button"
                className="profile-cancel-button"
                onClick={handleCancel}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {profileSuccess && (
          <p className="profile-success" role="status">
            {profileSuccess}
          </p>
        )}
      </header>

      <div className="profile-statistics">
        <div className="profile-stats-summary">
          <h3>Trip Statistics</h3>
          <p>Total stays: {staysError ? "-" : yearStays.length}</p>
          <p>Locations visited: {staysError ? "-" : locationsVisited}</p>
          <p>Nights stayed (known dates): {staysError ? "-" : nightsStayed}</p>
          <p>Average rating: {staysError ? "-" : averageRating}</p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={!!staysError || stays.length === 0}
        >
          Export JSON
        </button>

        {/* Year Selector */}
        <div className="year-slider">
          {["All", ...years].map((year) => (
            <button
              key={year}
              className={`year-button ${selectedYear === year ? "active" : ""}`}
              onClick={() => setSelectedYear(year)}
              aria-pressed={selectedYear === year}
            >
              {year}
            </button>
          ))}
        </div>

        <input
          className="profile-stay-search"
          type="search"
          placeholder="Search by hotel or location"
          aria-label="Search past stays"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
        />

        {removeError && <p role="alert">{removeError}</p>}
        {ratingError && <p role="alert">{ratingError}</p>}

        {staysError ? (
          <p className="error">Couldn't load stays: {staysError}</p>
        ) : visibleStays.length > 0 ? (
          <ul>
            {visibleStays.map((stay) => (
              <li key={stay.id} className="profile-stay-item">
                <div className="profile-stay-info">
                  <strong>{stay.hotel}</strong>
                  <span>
                    {stay.city}, {stay.date}
                  </span>

                  {stay.description && (
                    <p className="profile-stay-note">{stay.description}</p>
                  )}

                  <label>
                    Rating:{" "}
                    <select
                      value={stay.rating ?? ""}
                      disabled={ratingStay !== null || removingStay !== null}
                      onChange={(e) =>
                        updateRating(stay.id, Number(e.target.value))
                      }
                    >
                      <option value="" disabled>
                        Not rated
                      </option>
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <option key={rating} value={rating}>
                          {rating}/5
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => removeStay(stay.id)}
                  disabled={removingStay !== null || ratingStay !== null}
                  aria-label={`Remove ${stay.hotel} from history`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No stays found.</p>
        )}
      </div>

      <div className="profile-actions">
        <button
          className="profile-saved-button"
          onClick={() => navigate("/saved")}
          disabled={saving}
        >
          View Saved Items
        </button>

        <button className="sign-out" onClick={handleSignOut} disabled={saving}>
          Sign Out
        </button>
      </div>
    </div>
  );
}

export default Profile;
