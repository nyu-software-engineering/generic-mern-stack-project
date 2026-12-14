import "./EditSaved.css";
import { useState } from "react";
import { useSaved } from "../shared_content/SavedContent";
import { compressImage } from "../shared_content/compressImage";
import ImageSwipe from "../components/ImageSwipe";

function EditSaved(props) {
  const [draft, setDraft] = useState(props.description);
  const [uploadError, setUploadError] = useState("");
  const { savedItems } = useSaved();

  const current = savedItems.find(
    (item) => String(item.id) === String(props.id),
  );
  const [images, setImages] = useState(current?.imageSrc || []);

  let startsVisited = false;
  if (current && current.visited === true) {
    startsVisited = true;
  }
  const [visitedDraft, setVisitedDraft] = useState(startsVisited);

  const handleUpload = async (e) => {
    setUploadError("");
    try {
      const room = 5 - images.length;
      const files = [...e.target.files].slice(0, room);
      const newImages = await Promise.all(
        files.map((file) => compressImage(file)),
      );
      setImages((prev) => [...prev, ...newImages].slice(0, 5));
    } catch (err) {
      setUploadError("Couldn't read one of the photos");
    }
    e.target.value = "";
  };

  const handleRemove = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="edit-page-wrapper edit-saved-page">
      <div id="edit-card-container">
        <article className="edit-card">
          <div className="edit-image-and-edit">
            <div className="edit-card-image">
              <ImageSwipe images={images} alt={props.name || ""} />
            </div>
            <button
              id="EditSaved-BackBtn"
              className="back-button"
              onClick={props.goBack}
            >
              Back
            </button>
          </div>

          <div className="edit-card-info">
            <h3 className="edit-card-name">{props.name}</h3>
            <div className="edit-card-meta">
              {props.location && <span>{props.location}</span>}
              {props.date && <span>{props.date}</span>}
            </div>
            <iframe
              title={props.name}
              width="100%"
              height="250"
              style={{ border: 0, borderRadius: "12px", flexShrink: 0 }}
              loading="lazy"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(`${props.name} ${props.location || ""}`)}&z=15&output=embed`}
            />
            <label>
              Status:{" "}
              <select
                value={visitedDraft ? "visited" : "want"}
                onChange={(e) => setVisitedDraft(e.target.value === "visited")}
              >
                <option value="want">Want to go</option>
                <option value="visited">Visited</option>
              </select>
            </label>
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
            <p className="edit-description-label">Description:</p>
            <textarea
              className="edit-card-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            {uploadError && <p className="error">{uploadError}</p>}
            {images.length > 0 && (
              <div className="edit-photo-list">
                {images.map((src, i) => (
                  <div className="edit-photo" key={i}>
                    <img src={src} alt={`Photo ${i + 1}`} />
                    <button
                      type="button"
                      className="edit-photo-remove"
                      onClick={() => handleRemove(i)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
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
          onClick={() => props.onSave(props.id, draft, images, visitedDraft)}
        >
          Save Changes
        </button>
        <button className="EditSaved-Btn" onClick={() => props.onBook()}>
          {props.isBooked ? "Remove from Bookings" : "Book Hotel"}
        </button>
      </div>
    </div>
  );
}

export default EditSaved;
