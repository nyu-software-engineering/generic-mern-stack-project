import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import axios from "axios";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (email.trim() === "") {
      return setError("Email is required");
    }

    axios
      .post("/api/forgot-password", { email: email })
      .then(() => {
        navigate("/reset-password?email=" + email);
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
        <h1 className="text-3xl font-bold text-center">Forgot Password</h1>
        <p className="text-gray-500 text-center mt-2">
          Enter your email and we'll send you a code to reset your password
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

          {error !== "" ? (
            <p className="text-red-600 text-sm text-center">{error}</p>
          ) : null}

          <button
            type="submit"
            className="w-full mt-4 bg-purple-600 text-white p-3 rounded-lg font-semibold hover:bg-purple-700"
          >
            Send Code
          </button>
        </form>

        <p className="text-center mt-6 text-gray-600">
          Remembered it?{" "}
          <Link
            to="/login"
            className="text-purple-600 font-semibold hover:underline"
          >
            Log In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPassword;