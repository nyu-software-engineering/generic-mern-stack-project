import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import "./CreateEvent.css"

function CreateEvent() {
  const [location, setLocation] = useState("")
  const [time, setTime] = useState("")
  const [capacity, setCapacity] = useState("")
  const [caption, setCaption] = useState("")

  const [title, setTitle] = useState("")
  const [hobbies, setHobbies] = useState([])
  const [hobbyId, setHobbyId] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const navigate = useNavigate()

  useEffect(() => {
    fetch("/api/hobbies")
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => setHobbies(data))
      .catch(() => setError("Unable to load hobbies."))
  }, [])

  const canCreate = title.trim() && hobbyId && location.trim() && time && capacity >= 1

  const handleCreate = async () => {
    setSaving(true)
    setError("")
    try {
      const response = await fetch("/api/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("hobbyhubToken")}`
        },
        body: JSON.stringify({
          title, hobbyId: Number(hobbyId), location, date: time,
          capacity: Number(capacity), description: caption
        })
      })
      if (response.status === 401) return navigate("/login")
      if (!response.ok) throw new Error()
      const event = await response.json()
      if (event.latitude == null) {
        alert("Event saved. We couldn't verify the map location. Try adding the city or a public venue address.")
      }
      navigate(`/events/${event.id}`, { state: { from: "/my-hobbies" } })
    } catch {
      setError("Unable to create event. Check the details and try again.")
      setSaving(false)
    }
  }

  return (
    <div className="create-event-page">
      <h2>Create Event</h2>

      <input
        type="text"
        placeholder="Event title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />

      <select
        className="event-select"
        value={hobbyId}
        onChange={(e) => setHobbyId(e.target.value)}
      >
        <option value="">Choose a hobby</option>
        {hobbies.map(hobby => (
          <option key={hobby.id} value={hobby.id}>{hobby.name}</option>
        ))}
      </select>

      <input
        type="text"
        placeholder="Public venue and city"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
      />

      <input
        type="datetime-local"
        value={time}
        onChange={(e) => setTime(e.target.value)}
      />

      <input
        type="number"
        placeholder="Capacity"
        value={capacity}
        onChange={(e) => setCapacity(e.target.value)}
      />

      <textarea
        placeholder="Write a caption..."
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />

      {error && <p role="alert">{error}</p>}
      <button
        className="event-post-button"
        onClick={handleCreate}
        disabled={saving || !canCreate}
      >
        Create Event
      </button>
    </div>
  )
}

export default CreateEvent
