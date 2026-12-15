import { useState } from "react"
import "./CreatePost.css"

function CreatePost() {
  const [caption, setCaption] = useState("")
  const [selectedImage, setSelectedImage] = useState(null)
  const [linkedEvent, setLinkedEvent] = useState("")
  const [imagePreview, setImagePreview] = useState("")

  const handlePost = async () => {
  const token = sessionStorage.getItem("hobbyhubToken")
  const formData = new FormData()

  formData.append("caption", caption)
  formData.append("linkedEvent", linkedEvent)

  if (selectedImage) {
    formData.append("image", selectedImage)
  }

  try {
    const response = await fetch(
      "/api/posts",
      {
        method: "POST",
        headers: {
         Authorization: `Bearer ${token}`
        },
        body: formData
              }
            )

      if (!response.ok) {
        throw new Error("Failed to create post")
      }

      const data = await response.json()
      console.log("Post created:", data)

      setCaption("")
      setSelectedImage(null)
      setLinkedEvent("")
      setImagePreview("")
      
    } catch (error) {
      console.error("Error creating post:", error)
    }
  }

  function handleImageUpload(e) {
  const file = e.target.files[0]

  if (file && file.type.startsWith("image/")) {
    setSelectedImage(file)
    const reader = new FileReader()

    reader.onload = () => {
      setImagePreview(reader.result)
    }

    reader.readAsDataURL(file)
  }
}

  return (
    <div className="create-post-page">
      <h2>Create Post</h2>

      <div className="photo-options">
        <label className="photo-upload-button">
          Add Photo

          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            style={{ display: "none" }}
          />
        </label>

        <button>
          Take Photo
        </button>
      </div>

      {imagePreview && (
        <div className="photo-preview">
          <img src={imagePreview} alt="Selected photo" />

          <button onClick={() => {
          setSelectedImage(null)
          setImagePreview("")
        }}>
          Remove Photo
        </button>
        </div>
      )}

      <textarea
        placeholder="Write a caption..."
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />

      <select
        className="event-select"
        value={linkedEvent}
        onChange={(e) => setLinkedEvent(e.target.value)}
      >
        <option value="">Link an event (optional)</option>
        <option value="pottery">Pottery Workshop</option>
        <option value="pilates">Pilates Class</option>
        <option value="climbing">Climbing Meetup</option>
      </select>

      <button
        className="post-button"
        onClick={handlePost}
      >
        Post
      </button>
    </div>
  )
}

export default CreatePost