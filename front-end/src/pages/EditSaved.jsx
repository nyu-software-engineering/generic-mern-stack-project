import "./EditSaved.css";
import { useState } from "react";
import { useSaved } from "../shared_content/SavedContent";
import { compressImage } from "../shared_content/compressImage";
import ImageSwipe from "../components/ImageSwipe";

function EditSaved(props) {
  const [draft, setDraft] = useState(props.description);
  const [uploadError, setUploadError] = useState("");
  const { savedItems, addImages } = useSaved();

  const current = savedItems.find((item) => String(item.id) === String(props.id));
  const images = current?.imageSrc || [];

  const handleUpload = async (e) => {
    setUploadError("");
    try {
      const files = [...e.target.files].slice(0, 5);
      const newImages = await Promise.all(files.map((file) => compressImage(file)));
      await addImages(props.id, newImages);
    } catch (err) {
      setUploadError(err.message);
    }
    e.target.value = "";
  };

  return (
    <div className="edit-page-wrapper">
      <div id="edit-card-container">
        <article className="edit-card">
          <div className="edit-image-and-edit">
            <div className="edit-card-image">
              <ImageSwipe images={images} alt={props.name || ""} />
            </div>
            <button id="EditSaved-BackBtn" onClick={props.goBack}>
              Back
            </button>
          </div>

          <div className="edit-card-info">
            <h3 className="edit-card-name">{props.name}</h3>
            <div className="edit-card-meta">
              {props.location && <span>{props.location}</span>}
              {props.date && <span>{props.date}</span>}
            </div>
            <textarea
              className="edit-card-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <label>
              Add photos ({images.length}/5):
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={images.length >= 5}
                onChange={handleUpload}
              />
            </label>
            {uploadError && <p className="error">{uploadError}</p>}
          </div>
        </article>
      </div>

      <div id="edit-card-actions-container">
        <button
          className="EditSaved-Btn"
          onClick={() => props.onDelete(props.id)}
        >
          Delete
        </button>
        <button
          className="EditSaved-Btn"
          onClick={() => props.onSave(props.id, draft)}
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}

export default EditSaved;
