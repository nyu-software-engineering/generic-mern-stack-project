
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
    const [staysError, setStaysError] = useState("");
    const [removeError, setRemoveError] = useState("");
    const [removingStay, setRemovingStay] = useState(null);

    // Profile editing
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
            .then((res) =>
                res.ok ? res.json() : Promise.reject(res.status)
            )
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

    async function removeStay(id) {
        setRemovingStay(id);
        setRemoveError("");
        try {
            const response = await fetch(`/api/profile/stays/${encodeURIComponent(id)}`, { method: "DELETE" });
            if (!response.ok) throw new Error("Couldn't remove stay. Please try again.");
            setStays((items) => items.filter((stay) => stay.id !== id));
        } catch (error) {
            setRemoveError(error.message);
        } finally {
            setRemovingStay(null);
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
            setProfileError(
                "New password must be at least 8 characters."
            );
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
                throw new Error(
                    data.error || "Could not update profile."
                );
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

    const years = [
        ...new Set(stays.map((stay) => stay.date.slice(0, 4))),
    ].sort((a, b) => b - a);

    const visibleStays = stays
        .filter(
            (stay) =>
                selectedYear === "All" ||
                stay.date.startsWith(selectedYear)
        )
        .sort((a, b) => b.date.localeCompare(a.date));

    return (
        <div className="profile">
            {/* Profile Card */}
            <header className="profile-header">
                <h2 className="profile-title">My Profile</h2>

                {!editing ? (
                    <>
                        <div className="profile-identity">
                            <div className="profile-avatar">
                                {user?.username
                                    ?.charAt(0)
                                    .toUpperCase() || "?"}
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
                            <span aria-hidden="true">✎</span>
                            Edit Profile
                        </button>
                    </>
                ) : (
                    <form
                        className="profile-edit-form"
                        onSubmit={handleSave}
                    >
                        <label htmlFor="profile-username">
                            Username
                        </label>
                        <input
                            id="profile-username"
                            type="text"
                            autoComplete="username"
                            value={username}
                            onChange={(e) =>
                                setUsername(e.target.value)
                            }
                            disabled={saving}
                            required
                        />

                        <label htmlFor="profile-email">
                            Email
                        </label>
                        <input
                            id="profile-email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) =>
                                setEmail(e.target.value)
                            }
                            disabled={saving}
                            required
                        />

                        <label htmlFor="current-password">
                            Current Password
                        </label>
                        <input
                            id="current-password"
                            type="password"
                            autoComplete="current-password"
                            value={currentPassword}
                            onChange={(e) =>
                                setCurrentPassword(e.target.value)
                            }
                            disabled={saving}
                            required
                        />

                        <label htmlFor="new-password">
                            New Password (Optional)
                        </label>
                        <input
                            id="new-password"
                            type="password"
                            autoComplete="new-password"
                            placeholder="Leave blank to keep current password"
                            value={newPassword}
                            onChange={(e) =>
                                setNewPassword(e.target.value)
                            }
                            disabled={saving}
                        />

                        <label htmlFor="confirm-password">
                            Confirm New Password
                        </label>
                        <input
                            id="confirm-password"
                            type="password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) =>
                                setConfirmPassword(e.target.value)
                            }
                            disabled={saving}
                        />

                        {profileError && (
                            <p
                                className="profile-error"
                                role="alert"
                            >
                                {profileError}
                            </p>
                        )}

                        <div className="profile-edit-actions">
                            <button
                                type="submit"
                                className="profile-save-button"
                                disabled={saving}
                            >
                                {saving
                                    ? "Saving..."
                                    : "Save Changes"}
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
                    <p
                        className="profile-success"
                        role="status"
                    >
                        {profileSuccess}
                    </p>
                )}
            </header>

            {/* Hotel Stays Card */}
            <div className="profile-statistics">
                <div className="profile-stats-summary">
                    <div>
                        <h3>
                            {selectedYear === "All"
                                ? "Total Hotel Stays"
                                : `Hotel Stays in ${selectedYear}`}
                        </h3>

                        <div className="profile-stays-count">
                            {staysError
                                ? "—"
                                : String(
                                      visibleStays.length
                                  ).padStart(2, "0")}
                        </div>
                    </div>

                    <div
                        className="profile-stats-icon"
                        aria-hidden="true"
                    >
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect
                                x="4"
                                y="3"
                                width="16"
                                height="18"
                                rx="2"
                            />
                            <path d="M9 21v-5h6v5M8 7h2m4 0h2M8 11h2m4 0h2" />
                        </svg>
                    </div>
                </div>

                {/* Year Selector */}
                <div className="year-slider">
                    {["All", ...years].map((year) => (
                        <button
                            key={year}
                            className={`year-button ${
                                selectedYear === year
                                    ? "active"
                                    : ""
                            }`}
                            onClick={() => setSelectedYear(year)}
                            aria-pressed={selectedYear === year}
                        >
                            {year}
                        </button>
                    ))}
                </div>

                {/* Past Hotel Stays */}
                {removeError && <p role="alert">{removeError}</p>}
                {staysError ? (
                    <p className="error">
                        Couldn't load stays: {staysError}
                    </p>
                ) : visibleStays.length > 0 ? (
                    <ul>
                        {visibleStays.map((stay) => (
                            <li
                                key={stay.id}
                                className="profile-stay-item"
                            >
                                <div
                                    className="profile-stay-icon"
                                    aria-hidden="true"
                                >
                                    <svg
                                        width="20"
                                        height="20"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                                        <circle
                                            cx="12"
                                            cy="10"
                                            r="2.5"
                                        />
                                    </svg>
                                </div>

                                <div className="profile-stay-info">
                                    <strong>{stay.hotel}</strong>
                                    <span>
                                        {stay.city} · {stay.date}
                                    </span>
                                </div>
                                <button type="button" onClick={() => removeStay(stay.id)} disabled={removingStay !== null} aria-label={`Remove ${stay.hotel} from history`}>
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>No stays found.</p>
                )}
            </div>

            {/* Bottom Actions */}
            <div className="profile-actions">
                <button
                    className="profile-saved-button"
                    onClick={() => navigate("/saved")}
                    disabled={saving}
                >
                    <svg
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M6 4h12v17l-6-4-6 4V4Z" />
                    </svg>

                    <span>View Saved Items</span>
                    <span
                        className="profile-chevron"
                        aria-hidden="true"
                    >
                        ›
                    </span>
                </button>

                <button
                    className="sign-out"
                    onClick={handleSignOut}
                    disabled={saving}
                >
                    Sign Out
                </button>
            </div>
        </div>
    );
}

export default Profile;

