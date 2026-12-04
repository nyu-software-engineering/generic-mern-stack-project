import { useState, useEffect } from "react";
import axios from "axios";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Login from "./pages/Login";
import Layout from "./pages/Layout";
import Signup from "./pages/Signup";
import Explore from "./pages/Explore";
import ReviewForm from "./components/ReviewForm";
import Messages from "./pages/Messages";
import PostSubletPage from "./pages/PostSubletPage";
import Profile from "./pages/Profile";
import MyListings from "./pages/MyListings";
import SavedListings from "./pages/SavedListings";
import ViewDetails from "./pages/ViewDetails";
import EditProfile from "./pages/EditProfile";
import Verification from "./pages/Verification";
import PaymentMethods from "./pages/PaymentMethods";

import "./App.css";

function App() {
    const [savedListings, setSavedListings] = useState([]);
    const [saveError, setSaveError] = useState("");

    const savedIds = savedListings.map((listing) => listing.id);

    const [user, setUser] = useState(() => {
        try {
            const raw = localStorage.getItem("user");
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    const activeUserId = user?.id;

    useEffect(() => {
        if (!activeUserId) {
            return;
        }

        const controller = new AbortController();

        async function fetchSavedListings() {
            try {
                const response = await axios.get("/api/saved", {
                    headers: { "x-user-id": activeUserId },
                    signal: controller.signal,
                });

                if (!controller.signal.aborted) {
                    setSavedListings(response.data);
                }
            } catch (error) {
                if (controller.signal.aborted) {
                    return;
                }

                console.error("Error fetching saved listings:", error);
                setSavedListings([]);
                setSaveError("Could not load saved listings.");
            }
        }

        fetchSavedListings();

        return () => controller.abort();
    }, [activeUserId]);

    function handleLogout() {
        localStorage.removeItem("user");
        setUser(null);
        setSavedListings([]);
        setSaveError("");
    }

    function handleAccountChange(newUser) {
        setSavedListings([]);
        setSaveError("");
        setUser(newUser);
    }

    async function toggleSave(id) {
        if (!activeUserId) {
            setSaveError("Sign in to save listings.");
            return;
        }

        setSaveError("");

        const config = {
            headers: { "x-user-id": activeUserId },
        };

        try {
            if (savedIds.includes(id)) {
                await axios.delete(`/api/saved/${id}`, config);
            } else {
                await axios.post(`/api/saved/${id}`, null, config);
            }

            const response = await axios.get("/api/saved", config);
            setSavedListings(response.data);
        } catch (error) {
            console.error("Error updating saved listings:", error);
            setSaveError(
                "Could not update saved listings. Please try again."
            );
        }
    }

    return (
        <BrowserRouter>
            {saveError && <p role="alert">{saveError}</p>}

            <Routes>
                <Route path="/app" element={<Layout />}>
                    <Route
                        index
                        element={<Login onLogin={handleAccountChange} />}
                    />

                    <Route
                        path="explore"
                        element={
                            <Explore
                                savedIds={savedIds}
                                onToggleSave={toggleSave}
                            />
                        }
                    />

                    <Route
                        path="reviewForm/:targetUserId"
                        element={<ReviewForm userId={user?.id} />}
                    />

                    <Route
                        path="signUp"
                        element={<Signup onSignUp={handleAccountChange} />}
                    />

                    <Route
                        path="messages"
                        element={<Messages />}
                    />

                    <Route
                        path="post"
                        element={<PostSubletPage />}
                    />

                    <Route
                        path="my-listings"
                        element={<MyListings />}
                    />

                    <Route
                        path="profile"
                        element={
                            <Profile
                                user={user}
                                savedListings={savedListings}
                                onLogout={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="listings/:id"
                        element={<ViewDetails userId={user?.id} />}
                    />

                    <Route
                        path="edit-profile"
                        element={<EditProfile />}
                    />

                    <Route
                        path="verification"
                        element={<Verification />}
                    />

                    <Route
                        path="payment-methods"
                        element={<PaymentMethods />}
                    />

                    <Route
                        path="saved"
                        element={
                            <SavedListings
                                savedListings={savedListings}
                                onToggleSave={toggleSave}
                            />
                        }
                    />
                </Route>

                <Route
                    path="/"
                    element={<Login onLogin={handleAccountChange} />}
                />

                <Route
                    path="/signUp"
                    element={<Signup onSignUp={handleAccountChange} />}
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;