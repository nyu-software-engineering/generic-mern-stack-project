import { useState } from "react";
import { Link } from "react-router-dom";
import "./CreateAccount.css";

function CreateAccount() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [securityQuestion, setSecurityQuestion] = useState("");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (
      !name.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword ||
      !securityQuestion ||
      !securityAnswer.trim()
    ) {
      setError("Please fill out all fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
        name,
        email,
        password,
        securityQuestion,
        securityAnswer,
      }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Account creation failed.");
        return;
      }

      window.location.href = "/login";
    } catch (error) {
      setError("Unable to connect to the server. Please try again.");
    }
  };


  return (
    <main className="create-account-page">
      <div className="create-account-container">
        <div className="create-account-header">
          <h1>Create Account</h1>
          <p>
            Join HobbyHub and connect with people who share your interests.
          </p>
        </div>

        <form className="create-account-form" onSubmit={handleSubmit}>
          <div className="create-account-field">
            <label htmlFor="signup-name">Full Name</label>
            <input
              id="signup-name"
              type="text"
              placeholder="Enter your full name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>

          <div className="create-account-field">
            <label htmlFor="signup-email">Email Address</label>
            <input
              id="signup-email"
              type="email"
              placeholder="Enter your email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="create-account-field">
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              placeholder="Create a password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          <div className="create-account-field">
            <label htmlFor="signup-confirm-password">
              Confirm Password
            </label>
            <input
              id="signup-confirm-password"
              type="password"
              placeholder="Confirm your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </div>

          <div className="create-account-field">
            <label htmlFor="signup-security-question">
              Security Question
            </label>
            <select
              id="signup-security-question"
              value={securityQuestion}
              onChange={(event) => setSecurityQuestion(event.target.value)}
              required
            >
              <option value="">Select a security question</option>
              <option value="What was the name of your first pet?">
                What was the name of your first pet?
              </option>
              <option value="What city were you born in?">
                What city were you born in?
              </option>
              <option value="What was the name of your elementary school?">
                What was the name of your elementary school?
              </option>
            </select>
          </div>

          <div className="create-account-field">
            <label htmlFor="signup-security-answer">
              Security Answer
            </label>
            <input
              id="signup-security-answer"
              type="password"
              placeholder="Enter your answer"
              value={securityAnswer}
              onChange={(event) => setSecurityAnswer(event.target.value)}
              minLength={3}
              autoComplete="off"
              required
            />
          </div>

          {error && (
            <p className="create-account-error" role="alert">
              {error}
            </p>
          )}

          <button className="create-account-button" type="submit">
            Create Account
          </button>
        </form>

        <p className="create-account-login">
          Already have an account?{" "}
          <Link to="/login">Log In</Link>
        </p>
      </div>
    </main>
  );
}

export default CreateAccount;
