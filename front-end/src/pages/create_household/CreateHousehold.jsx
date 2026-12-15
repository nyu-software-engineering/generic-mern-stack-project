import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createHousehold } from "./householdApi";
import { logout } from "../login/authApi";
import HeaderButtons from "../../components/Header";
import "./CreateHousehold.css";
import "../assets/CreateAsset.css";
const MAX_NAME_LENGTH = 50;
const MAX_ADDRESS_LENGTH = 100;

const CreateHousehold = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    address: "",
  });
  // const [name, setName] = useState("");
  const [errors, setErrors] = useState({});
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
    setErrors({});

    const newErrors = {};

    if (!formData.name.trim()) newErrors.name = "Household name is required";

    if (!formData.address.trim()) newErrors.address = "Address is required";
    else if (formData.address.trim().length > MAX_ADDRESS_LENGTH) {
      newErrors.address = `Address must be ${MAX_ADDRESS_LENGTH} characters or less`;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setLoading(true);
    try {
      // saves the household in MongoDB with the logged-in user as the owner
      const result = await createHousehold(formData);

      if (result.unauthorized) {
        // session expired or never logged in: clear it and go log in
        logout();
        navigate("/");
      } else if (result.errors) {
        // the back-end's express-validator messages, one per field
        setErrors(result.errors);
      } else if (result.household) {
        setCreated(result);

      } else {
        setErrors({ form: "Something went wrong. Please try again." });

      }

    } catch {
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
    } catch {
      setCopied(false);
    }
  };

  // after the household is made, show the invite code so roommates can join
  if (created) {
    return (
      <div className="create-page-container create-household-page">
        <HeaderButtons backTo="/home" />
        <main className="form-main-container">
          <div className="household-form household-created">
            <h1>Household Created</h1>
            <p className="fieldText">
              <strong>{created.household.name}</strong> is ready.
            </p>
            {created.household.address && (
              <p className="fieldText householdAddress">{created.household.address}</p>
            )}
            <p className="fieldText">Share this code with your roommates so they can join:</p>
            <div className="inviteCodeBox">{created.household.invite_code}</div>
            <div className="createdActions">
              <button className="submit-button" type="button" onClick={handleCopy}>
                {copied ? "Copied!" : "Copy Code"}
              </button>
              <button className="submit-button" type="button" onClick={() => navigate("/home")}>
                Go to my households
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="create-page-container create-household-page">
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
              maxLength={MAX_ADDRESS_LENGTH}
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
