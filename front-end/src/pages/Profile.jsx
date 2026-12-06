import {useEffect, useState } from "react";
import {useNavigate} from "react-router-dom";
import "./Profile.css";

function Profile() {    
    const navigate = useNavigate();

    const [user, setUser] = useState(null);
    const [displayName, setDisplayName] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileStatus, setProfileStatus] = useState(null);
    const [stays, setStays] = useState([]);
    const [selectedYear, setSelectedYear] = useState("All");
    const [staysError, setStaysError] = useState("");

    useEffect(() => {
        fetch("/api/auth/me", { credentials: "include" })
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .then((data) => {
            setUser(data.user);
            setDisplayName(data.user.displayName ?? "");
        })
        .catch(() => navigate("/signin")); 
         fetch("/api/profile/stays", { credentials: "include" })
        .then((res) => {
            if (!res.ok) throw new Error(`Server error ${res.status}`);
            return res.json();
        })
        .then((data) => setStays(data))
        .catch((error) => setStaysError(error.message));
    }, [navigate]);

    async function handleSaveProfile(event) {
        event.preventDefault();
        setSavingProfile(true);
        setProfileStatus(null);
        try {
            const response = await fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ displayName }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Could not save profile.");
            setDisplayName(data.displayName);
            setProfileStatus({ message: "Profile saved." });
        } catch (error) {
            setProfileStatus({ error: error.message });
        } finally {
            setSavingProfile(false);
        }
    }

    async function handleSignOut() {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      navigate("/signin", { replace: true });
    }
    
    const years = [...new Set(stays.map((stay) => stay.date.slice(0, 4)))]
        .sort((a, b) => b - a);
    
   
    const visibleStays = stays
        .filter((stay) => selectedYear === "All" || stay.date.startsWith(selectedYear))
        .sort((a, b) => b.date.localeCompare(a.date));

    return (
        <div className="profile">
            <header className="profile-header">
                <h2>Profile</h2>
                <p>Email: {user?.email}</p>
                {user && (
                    <form className="profile-edit" onSubmit={handleSaveProfile}>
                        <label htmlFor="display-name">Display name</label>
                        <input
                            id="display-name"
                            autoComplete="nickname"
                            value={displayName}
                            onChange={(event) => {
                                setDisplayName(event.target.value);
                                setProfileStatus(null);
                            }}
                            maxLength={80}
                            required
                            disabled={savingProfile}
                        />
                        <button type="submit" disabled={savingProfile}>Save profile</button>
                        {profileStatus?.error && <p role="alert">{profileStatus.error}</p>}
                        {profileStatus?.message && <p role="status">{profileStatus.message}</p>}
                    </form>
                )}
            </header>
            <div className="profile-statistics">
                <h3>Statistics</h3>
                
                {/* Swipeable year selector */}
                <div className="year-slider">
                    {["All", ...years].map((year) => (
                        <button
                            key={year}
                            className={`year-button ${selectedYear === year ? "active" : ""}`}
                            onClick={() => setSelectedYear(year)}
                        >
                            {year}
                        </button>
                    ))}
                </div>
                

                <p>
                {selectedYear === "All" ? "Total hotel stays" : `Stays in ${selectedYear}`}: {visibleStays.length}
                </p>
                {staysError ? (
                    <p className="error">Couldn't load stays: {staysError}</p>
                ) : visibleStays.length > 0 ? (
                    <ul>
                        {visibleStays.map((stay) => (
                            <li key={stay.id}>
                                {stay.hotel} - {stay.city} ({stay.date})
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>No stays found.</p>
                )}

                
            </div>

            <div className="profile-actions">
                <button onClick={() => navigate("/saved")}>View Saved Items</button>
                <button className="sign-out" onClick={handleSignOut }>Sign Out</button>
            </div>
        </div>
    );
}

export default Profile;
