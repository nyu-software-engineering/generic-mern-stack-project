import { useEffect, useRef, useState } from "react"
import "./CreatePost.css"

function CreatePost() {
  const [caption, setCaption] = useState("")
  const [selectedImage, setSelectedImage] = useState(null)
  const [linkedEvent, setLinkedEvent] = useState("")
  const [imagePreview, setImagePreview] = useState("")

  const [events, setEvents] = useState([])
  const camera = useRef(null)

  useEffect(() => {
    fetch("/api/events")
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => setEvents(data))
      .catch(() => setEvents(null))
  }, [])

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
  e.target.value = ""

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

        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={handleImageUpload}
        />
        <button onClick={() => camera.current.click()}>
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
        {events ? events.map(event => (
          <option key={event.id} value={event.id}>{event.title} · {event.day}</option>
        )) : <option disabled>Events unavailable</option>}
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