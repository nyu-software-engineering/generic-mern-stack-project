import { useState } from "react";
import { Link } from "react-router-dom";
import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png";
import { requestPasswordReset } from "./passwordApi";
import "../login/Login.css";
import "./ForgotPassword.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setFieldError("Email is required");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFieldError("Enter a valid email address");
      return;
    }
    setFieldError("");

    setLoading(true);
    try {
      const result = await requestPasswordReset(email.trim());
      if (result.error) {
        setError(result.error);
      } else {
        setMessage(result.message);
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    }
    setLoading(false);
  };

  return (
    <div className="loginContainer">
      <img src={SplitLeaseLogo} alt="SplitLease logo" className="loginLogo" />

      <form className="loginCard" onSubmit={handleSubmit} noValidate>
        <h1 className="loginTitle">Forgot Password</h1>
        <p className="loginSubtitle">
          Enter your email and we&apos;ll send you a link to reset your password
        </p>

        {error && (
          <div className="loginAlert" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="passwordSuccess" role="status">
            {message}
          </div>
        )}

        <label className="loginLabel" htmlFor="forgotEmail">
          Email
        </label>
        <input
          id="forgotEmail"
          type="email"
          className={fieldError ? "loginInput loginInputError" : "loginInput"}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        {fieldError && <p className="loginFieldError">{fieldError}</p>}

        <button className="loginButton" type="submit" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </button>

        <p className="loginRegisterPrompt">
          Remembered it?{" "}
          <Link to="/" className="loginRegisterLink">
            Back to log in
          </Link>
        </p>
      </form>
    </div>
  );
};

export default ForgotPassword;
