import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png";
import { resetPassword } from "./passwordApi";
import "../login/Login.css";
import "./ForgotPassword.css";

const MIN_PASSWORD_LENGTH = 8;

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (!password) {
      newErrors.password = "Password is required";
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      newErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
    }
    if (confirmPassword !== password) {
      newErrors.confirmPassword = "Passwords do not match";
    }
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      const result = await resetPassword(token, password, confirmPassword);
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

  if (!token) {
    return (
      <div className="loginContainer">
        <img src={SplitLeaseLogo} alt="SplitLease logo" className="loginLogo" />
        <div className="loginCard">
          <h1 className="loginTitle">Reset Password</h1>
          <div className="loginAlert" role="alert">
            This reset link is missing its code. Ask for a new one.
          </div>
          <Link to="/forgot-password" className="loginRegisterLink passwordCenter">
            Get a new reset link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="loginContainer">
      <img src={SplitLeaseLogo} alt="SplitLease logo" className="loginLogo" />

      <form className="loginCard" onSubmit={handleSubmit} noValidate>
        <h1 className="loginTitle">Reset Password</h1>
        <p className="loginSubtitle">Choose a new password for your account</p>

        {error && (
          <div className="loginAlert" role="alert">
            {error}
          </div>
        )}

        {message ? (
          <>
            <div className="passwordSuccess" role="status">
              {message}
            </div>
            <Link to="/" className="loginButton passwordButtonLink">
              Go to log in
            </Link>
          </>
        ) : (
          <>
            <label className="loginLabel" htmlFor="resetPassword">
              New password
            </label>
            <input
              id="resetPassword"
              type="password"
              className={errors.password ? "loginInput loginInputError" : "loginInput"}
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            {errors.password && <p className="loginFieldError">{errors.password}</p>}

            <label className="loginLabel" htmlFor="resetConfirmPassword">
              Confirm new password
            </label>
            <input
              id="resetConfirmPassword"
              type="password"
              className={
                errors.confirmPassword ? "loginInput loginInputError" : "loginInput"
              }
              placeholder="Type it again"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
            {errors.confirmPassword && (
              <p className="loginFieldError">{errors.confirmPassword}</p>
            )}

            <button className="loginButton" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Reset password"}
            </button>
          </>
        )}
      </form>
    </div>
  );
};

export default ResetPassword;
