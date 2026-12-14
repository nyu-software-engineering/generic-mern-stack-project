import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import HeaderButtons from '../../components/HeaderButtons';
import { logout, saveCurrentUser } from '../login/authApi';
import './Profile.css';

// first letters of the first and last name, shown in the avatar circle
const getInitials = (firstName = '', lastName = '') =>
    `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase() || '?';

const Profile = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [error, setError] = useState('');
    // which edit form is open: 'name', 'payment' or null
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState({});
    const [formError, setFormError] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);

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

    const openEditor = (section) => {
        setMessage('');
        setFormError('');
        if (editing === section) {
            setEditing(null);
            return;
        }
        setEditing(section);
        setForm(section === 'name'
            ? { firstName: user.firstName, lastName: user.lastName }
            : { venmoHandle: user.venmoHandle || '', zelleHandle: user.zelleHandle || '' });
    };

    const handleChange = (e) => {
        setForm(current => ({ ...current, [e.target.name]: e.target.value }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setFormError('');

        if (editing === 'name' && !form.firstName.trim()) {
            setFormError("First name can't be empty");
            return;
        }

        setSaving(true);
        try {
            // saves the changes to MongoDB for the logged-in user
            const { data } = await axios.patch('/api/me', form);
            setUser(data.user);
            saveCurrentUser(data.user);
            setMessage(editing === 'name' ? 'Name updated' : 'Payment info updated');
            setEditing(null);
        } catch (err) {
            setFormError(
                (err.response && err.response.data && err.response.data.error)
                || 'Could not save your changes. Please try again.'
            );
        }
        setSaving(false);
    };

    const handleLogout = () => {
        // forget the token and saved user so the next person can't use this account
        logout();
        navigate('/');
    };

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
                    
                    <div className="settings-list">
                        {message && <p className="profile-success" role="status">{message}</p>}

                        <button
                            className="settings-button"
                            onClick={() => openEditor('name')}
                            aria-expanded={editing === 'name'}
                        >
                            <span>Name</span>
                            <span className="settings-value">{user.firstName} {user.lastName}</span>
                        </button>

                        {editing === 'name' && (
                            <form className="settings-form" onSubmit={handleSave} noValidate>
                                <label htmlFor="profileFirstName">First name</label>
                                <input
                                    id="profileFirstName"
                                    name="firstName"
                                    value={form.firstName}
                                    onChange={handleChange}
                                    maxLength={50}
                                />
                                <label htmlFor="profileLastName">Last name</label>
                                <input
                                    id="profileLastName"
                                    name="lastName"
                                    value={form.lastName}
                                    onChange={handleChange}
                                    maxLength={50}
                                />
                                {formError && <p className="profile-error" role="alert">{formError}</p>}
                                <div className="settings-form-actions">
                                    <button type="button" onClick={() => setEditing(null)}>Cancel</button>
                                    <button type="submit" className="settings-save" disabled={saving}>
                                        {saving ? 'Saving...' : 'Save'}
                                    </button>
                                </div>
                            </form>
                        )}

                        <button
                            className="settings-button"
                            onClick={() => openEditor('payment')}
                            aria-expanded={editing === 'payment'}
                        >
                            <span>Preferred Payment</span>
                            <span className="settings-value">
                                {[user.venmoHandle && `Venmo @${user.venmoHandle}`, user.zelleHandle && `Zelle ${user.zelleHandle}`]
                                    .filter(Boolean).join(' · ') || 'Not set'}
                            </span>
                        </button>

                        {editing === 'payment' && (
                            <form className="settings-form" onSubmit={handleSave} noValidate>
                                <label htmlFor="profileVenmo">Venmo username</label>
                                <input
                                    id="profileVenmo"
                                    name="venmoHandle"
                                    placeholder="@your-venmo"
                                    value={form.venmoHandle}
                                    onChange={handleChange}
                                    maxLength={31}
                                />
                                <label htmlFor="profileZelle">Zelle email or phone</label>
                                <input
                                    id="profileZelle"
                                    name="zelleHandle"
                                    placeholder="you@example.com"
                                    value={form.zelleHandle}
                                    onChange={handleChange}
                                    maxLength={100}
                                />
                                {formError && <p className="profile-error" role="alert">{formError}</p>}
                                <div className="settings-form-actions">
                                    <button type="button" onClick={() => setEditing(null)}>Cancel</button>
                                    <button type="submit" className="settings-save" disabled={saving}>
                                        {saving ? 'Saving...' : 'Save'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>

                    <div className="logout-container">
                        <button className="logout-button" onClick={handleLogout}>
                            Logout
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default Profile;
