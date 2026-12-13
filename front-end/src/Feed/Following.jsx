import { useEffect, useState } from "react"
import Post from "./Post"
import "./Feed.css"

function Following() {
  const [posts, setPosts] = useState([])
  const [updates, setUpdates] = useState([])
  const [searchTerm, setSearchTerm] = useState("")

  useEffect(() => {
  const token = sessionStorage.getItem("hobbyhubToken")

  fetch("/api/following", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error("Failed to load following")
      }

      return response.json()
    })
    .then((data) => {
      setPosts(data.posts)
      setUpdates(data.updates)
    })
    .catch((error) =>
      console.error("Error loading following:", error)
    )
}, [])

  return (
    <div className="feed-page">
      <input
        className="feed-search"
        type="text"
        placeholder="Search following..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      <div className="updates-banner">
        {updates.map((update) => (
          <div className="update-card" key={update.id}>
            <strong>{update.username}</strong>
            <span>{update.message}</span>
          </div>
        ))}
      </div>

      {filteredPosts.map((post) => (
        <Post key={post.id} post={post} />
      ))}
      
    </div>
  )
}

export default Following