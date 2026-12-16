import { useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import Post from "./Post"
import "./Feed.css"

function Following() {
  const [posts, setPosts] = useState([])
  const [updates, setUpdates] = useState([])
  const [searchTerm, setSearchTerm] = useState("")

  const [unauthorized, setUnauthorized] = useState(!sessionStorage.getItem("hobbyhubToken"))

  function removeAuthor(username) {
    setPosts(current => current.filter(post => post.username !== username))
    setUpdates(current => current.filter(update => update.username !== username))
  }

  useEffect(() => {
    const controller = new AbortController()
    const token = sessionStorage.getItem("hobbyhubToken")

    if (!token) return

    const timer = setTimeout(() => {
      fetch(`/api/following?search=${encodeURIComponent(searchTerm)}`, {
        headers: {
          Authorization: `Bearer ${token}`
        },
        signal: controller.signal
      })
        .then((response) => {
          if (response.status === 401) setUnauthorized(true)
          if (!response.ok) {
            throw new Error("Failed to load following")
          }

          return response.json()
        })
        .then((data) => {
          setPosts(data.posts)
          setUpdates(data.updates)
        })
        .catch((error) => {
          if (error.name !== "AbortError") {
            console.error("Error loading following:", error)
          }
        })
    }, 300)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchTerm])

  if (unauthorized) return <Navigate to="/login" replace />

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

      {posts.map((post) => (
        <Post
          key={post.id}
          post={{ ...post, following: true }}
          onFollowChange={removeAuthor}
        />
      ))}
    </div>
  )
}

export default Following