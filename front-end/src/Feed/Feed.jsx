import Post from "./Post";
import { useEffect, useState } from "react"
import "./Feed.css"
import { Link } from "react-router-dom"

function Feed() {

  const [posts, setPosts] = useState([])
  const [searchTerm, setSearchTerm] = useState("")

  function removePost(id) {
    setPosts(current => current.filter(post => post.id !== id))
  }

  function updateFollowing(username, following) {
    setPosts(current => current.map(post =>
      post.username === username ? { ...post, following } : post
    ))
  }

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
        <Post
          key={post.id}
          post={post}
          onFollowChange={updateFollowing}
          onDelete={() => removePost(post.id)}
        />
      ))}
    </div>
  )
}

export default Feed
