import { useState } from "react";
import { Link } from "react-router-dom";
import "./Login.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [securityQuestion, setSecurityQuestion] = useState("");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFindQuestion = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/security-question", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to process request.");
        return;
      }

      if (!data.question) {
        setMessage(
          "Password recovery is unavailable for this account. Please contact support."
        );
        return;
      }

      setSecurityQuestion(data.question);
      setStep(2);
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          securityAnswer,
          newPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to reset password.");
        return;
      }

      setMessage("Password updated successfully! You can now log in.");
      setStep(3);
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-container">
        <div className="login-header">
          <h1>Forgot Password?</h1>
          <p>Reset your password using your security question.</p>
        </div>

        {step === 1 && (
          <form className="login-form" onSubmit={handleFindQuestion}>
            <div className="login-field">
              <label htmlFor="reset-email">Email Address</label>
              <input
                id="reset-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <button
              className="login-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Loading..." : "Continue"}
            </button>
          </form>
        )}

        {step === 2 && (
          <form className="login-form" onSubmit={handleResetPassword}>
            <div className="login-field">
              <label htmlFor="reset-answer">{securityQuestion}</label>
              <input
                id="reset-answer"
                type="password"
                placeholder="Enter your answer"
                value={securityAnswer}
                onChange={(event) => setSecurityAnswer(event.target.value)}
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="reset-password">New Password</label>
              <input
                id="reset-password"
                type="password"
                placeholder="Enter a new password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="reset-confirm-password">
                Confirm New Password
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                placeholder="Confirm your new password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>

            <button
              className="login-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        )}

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        {message && <p role="status">{message}</p>}

        {step === 3 && (
          <p className="login-signup">
            <Link to="/login">Return to Login</Link>
          </p>
        )}

        {step !== 3 && (
          <p className="login-signup">
            Remember your password? <Link to="/login">Log In</Link>
          </p>
        )}
      </div>
    </main>
  );
}

export default ForgotPassword;
