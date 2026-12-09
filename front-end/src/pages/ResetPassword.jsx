import { Link, useSearchParams } from "react-router-dom";
import { useState } from "react";
import axios from "axios";

function ResetPassword() {
  const [urlSearchParams] = useSearchParams();
  const [email, setEmail] = useState(urlSearchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (
      email.trim() === "" ||
      code.trim() === "" ||
      newPassword.trim() === "" ||
      confirmPassword.trim() === ""
    ) {
      return setError("All fields are required");
    }
    if (code.trim().length !== 8) {
      return setError("Invalid code");
    }
    if (newPassword.length < 8) {
      return setError("Password must have at least 8 characters");
    }
    if (newPassword !== confirmPassword) {
      return setError("Passwords do not match");
    }

    axios
      .post("/api/reset-password", {
        email: email,
        code: code.trim(),
        newPassword: newPassword,
      })
      .then((response) => {
        setMessage(response.data.message);
        setCode("");
        setNewPassword("");
        setConfirmPassword("");
      })
      .catch((err) => {
        console.error(err);
        if (err.response && err.response.data && err.response.data.message) {
          setError(err.response.data.message);
        } else {
          setError("Could not reach the server.");
        }
      });
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-full max-w-md p-8">
        <h1 className="text-3xl font-bold text-center">Reset Password</h1>
        <p className="text-gray-500 text-center mt-2">
          If the account exists, we've sent it an 8-digit code. It works for 1 hour.
        </p>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-8 flex flex-col gap-4"
        >
          <div>
            <label htmlFor="email" className="block mb-2 font-medium">
              Email
            </label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
              className="w-full border border-gray-300 rounded-lg p-3"
            />
          </div>
          <div>
            <label htmlFor="code" className="block mb-2 font-medium">
              Code
            </label>
            <input
              type="text"
              id="code"
              inputMode="numeric"
              maxLength={8}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="8-digit code from the email"
              className="w-full border border-gray-300 rounded-lg p-3"
            />
          </div>
          <div>
            <label htmlFor="newPassword" className="block mb-2 font-medium">
              New Password
            </label>
            <input
              type="password"
              id="newPassword"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="w-full border border-gray-300 rounded-lg p-3"
            />
          </div>
          <div>
            <label htmlFor="confirmPassword" className="block mb-2 font-medium">
              Confirm New Password
            </label>
            <input
              type="password"
              id="confirmPassword"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Type it again"
              className="w-full border border-gray-300 rounded-lg p-3"
            />
          </div>

          {error !== "" ? (
            <p className="text-red-600 text-sm text-center">{error}</p>
          ) : null}
          {message !== "" ? (
            <p className="text-green-700 text-sm text-center">{message}</p>
          ) : null}

          <button
            type="submit"
            className="w-full mt-4 bg-purple-600 text-white p-3 rounded-lg font-semibold hover:bg-purple-700"
          >
            Reset Password
          </button>
        </form>

        <p className="text-center mt-6 text-gray-600">
          Didn't get a code?{" "}
          <Link
            to="/forgot-password"
            className="text-purple-600 font-semibold hover:underline"
          >
            Send a new one
          </Link>
        </p>
        <p className="text-center mt-2 text-gray-600">
          <Link
            to="/login"
            className="text-purple-600 font-semibold hover:underline"
          >
            Back to Log In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ResetPassword;