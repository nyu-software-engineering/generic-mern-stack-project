import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createHousehold } from "./householdApi";
import { getCurrentUser } from "../login/authApi";
import HeaderButtons from "../../components/Header";
import "./CreateHousehold.css";
import "../assets/CreateAsset.css";
const MAX_NAME_LENGTH = 50;

const CreateHousehold = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    address: "",
  });
  // const [name, setName] = useState("");
  const [errors, setErrors] = useState("");
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrors("");

    const newErrors = {};

    if (!formData.name.trim()) newErrors.name = "Household name is required";

    if (!formData.address.trim()) newErrors.address = "Address is required";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    // if (!name.trim()) {
    //   setError("Household name is required");
    //   return;
    // }

    setLoading(true);
    try {
      const currentUser = getCurrentUser();
      const result = await createHousehold(
        formData,
        currentUser ? currentUser.id : null,
      );

      if (result.errors) {
        setErrors(result.errors.name || "Please check the household name");

      } else if (result.household) {
        setCreated(result);

      } else {
        setErrors({ form: "Something went wrong. Please try again." });

      }

    } catch (err) {
      setErrors({
        form: "Could not reach the server. Please try again."
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(created.household.invite_code);
      setCopied(true);
    } catch (err) {
      setCopied(false);
    }
  };

  // after the household is made, show the invite code so roommates can join
  if (created) {
    return (
      <div className="create-page-container">
      <HeaderButtons backTo="/home" />
        <h1>Household Created</h1>
        <p className="fieldText">{created.household.name} is ready.</p>
        <p className="fieldText">Share this code with your roommates so they can join:</p>
        <div className="inviteCodeBox">{created.household.invite_code}</div>
        <button className="submit-button" type="button" onClick={handleCopy}>
          {copied ? "Copied!" : "Copy Code"}
        </button>
        <button className="submit-button" type="button" onClick={() => navigate("/home")}>
          Continue
        </button>
      </div>
    );
  }

  return (
    <div className="create-page-container">
    <HeaderButtons backTo="/home" />

     <main className="form-main-container">
      <form className="household-form" onSubmit={handleSubmit} noValidate> 

      <h1>Create Household</h1>

        <div className="form-group">
            <label htmlFor="name">Household Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              placeholder="e.g. The Apartment"
              maxLength={MAX_NAME_LENGTH}
              onChange={handleChange}
            />
            {errors.name && <p className="errorText">{errors.name}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="address">Address</label>
            <input
              type="text"
              id="address"
              name="address"
              value={formData.address}
              placeholder="e.g. 123 Main St, Apt 4B, New York, NY"
              onChange={handleChange}
            />

        {errors.address && <p className="errorText">{errors.address}</p>}
        </div>
        
        {errors.form && <p className="errorText">{errors.form}</p>}

        <button className="submit-button" type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create Household"}
        </button>
      </form> 
      </main>
    </div>
  );
};

export default CreateHousehold;
