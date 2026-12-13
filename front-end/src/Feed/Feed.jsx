import Post from "./Post";
import { useEffect, useState } from "react"
import "./Feed.css"
import { Link } from "react-router-dom"

function Feed() {

  const [posts, setPosts] = useState([])
  const [searchTerm, setSearchTerm] = useState("")

  useEffect(() => {
  const controller = new AbortController()
  const token = sessionStorage.getItem("hobbyhubToken")

  const timer = setTimeout(() => {
    fetch(`/api/posts?search=${encodeURIComponent(searchTerm)}`, {
      headers: token ? {
        Authorization: `Bearer ${token}`
      } : {},
      signal: controller.signal
    })
      .then(response => {
        if (!response.ok) {
          throw new Error("Failed to load posts")
        }

        return response.json()
      })
      .then(data => setPosts(data))
      .catch(error => {
        if (error.name !== "AbortError") {
          console.error("Error loading posts:", error)
        }
      })
  }, 300)

  return () => {
    clearTimeout(timer)
    controller.abort()
  }
}, [searchTerm])

  const filteredPosts = posts.filter((post) =>
    post.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    post.caption.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="feed-page">
      <input
        className="feed-search"
        type="text"
        placeholder="Search posts..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      <div className="feed-actions">
        <Link to="/create-post" className="feed-action-button">
          Create Post
        </Link>

        <Link to="/create-event" className="feed-action-button">
          Create Event
        </Link>
      </div>

      {posts.map((post) => (
        <Post key={post.id} post={post} />
      ))}
    </div>
  )
}

export default Feed