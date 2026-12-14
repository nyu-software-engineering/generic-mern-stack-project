import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import HeaderButtons from '../../components/HeaderButtons';
import { logout } from '../login/authApi';
import './Profile.css';

// first letters of the first and last name, shown in the avatar circle
const getInitials = (firstName = '', lastName = '') =>
    `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase() || '?';

const Profile = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        // /api/me reads the logged-in user from MongoDB using their JWT
        axios.get("/api/me")
            .then(({ data }) => {
                setUser(data.user);
            })
            .catch(err => {
                // no token or an expired one: clear it and send them to log in again
                if (err.response && err.response.status === 401) {
                    logout();
                    navigate('/');
                    return;
                }
                setError('Could not load your profile. Please try again.');
            });
    }, [navigate]);

    if (error) {
        return (
            <div className="mainContainer">
                <HeaderButtons backTo="/home"/>
                <p className="profile-error" role="alert">{error}</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="mainContainer">
                <HeaderButtons backTo="/home"/>
                <p className="profile-loading">Loading your profile...</p>
            </div>
        );
    }

    return (
        <div className="mainContainer">
            <HeaderButtons backTo="/home"/>
            <div className="profile-header-card">
                <div className="profile-pic-container">
                    <div className="profile-avatar profile-initials" aria-hidden="true">
                        {getInitials(user.firstName, user.lastName)}
                    </div>
                </div>
                <div className="profile-info">
                    <h2 className="profile-name">
                        {user.firstName} {user.lastName}
                    </h2>
                    <p className="profile-email">{user.email}</p>
                    <p className="profile-households">
                        {user.householdIds.length === 1
                            ? 'Member of 1 household'
                            : `Member of ${user.householdIds.length} households`}
                    </p>
                </div>
            </div>

            <div className="account-section">
                <h3 className="section-title">My Account</h3>
                
                <div className="account-outer-container">
                    
                    {/* Settings Options */}
                    <div className="settings-list">
                        <button className="settings-button">
                            <span>Name</span>
                        </button>
                        {/* <button className="settings-button">
                            <span>Profile Picture</span>
                        </button> */}
                        <button className="settings-button">
                            <span>Preferred Payment</span>
                        </button>
                        {/* <button className="settings-button">
                            <span>Account Security</span>
                        </button> */}
                    </div>

                    <div className="logout-container">
                        <button className="logout-button" onClick={() => navigate('/')}>
                            Logout
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default Profile;
