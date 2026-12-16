import { useState } from "react"
import { Link, useLocation } from "react-router-dom"

function Post({ post, onFollowChange, onDelete }) {
  const { pathname } = useLocation()
  const [followLoading, setFollowLoading] = useState(false)
  const [followError, setFollowError] = useState("")
  const [liked, setLiked] = useState(post.liked || false)
  const [likes, setLikes] = useState(post.likes || 0)
  const [likeError, setLikeError] = useState("")
  const [likeLoading, setLikeLoading] = useState(false)
  const [comments, setComments] = useState(post.comments || [])
  const [commentText, setCommentText] = useState("")
  const [showComments, setShowComments] = useState(false)
  const [commentError, setCommentError] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [deleteError, setDeleteError] = useState("")

  async function handleDelete() {
    setShowMenu(false)
    if (!window.confirm("Delete this post? This cannot be undone.")) return

    setDeleting(true)
    setDeleteError("")
    try {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${sessionStorage.getItem("hobbyhubToken")}` }
      })
      if (!response.ok) throw new Error()
      onDelete()
    } catch {
      setDeleteError("Unable to delete post. Please try again.")
      setDeleting(false)
    }
  }

  async function handleFollow() {
    setFollowLoading(true)
    setFollowError("")
    try {
      const response = await fetch("/api/following", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("hobbyhubToken")}`
        },
        body: JSON.stringify({ username: post.username, following: !post.following })
      })
      if (!response.ok) throw new Error()
      onFollowChange(post.username, !post.following)
    } catch {
      setFollowError("Unable to update following.")
    } finally {
      setFollowLoading(false)
    }
  }

async function handleLike() {
  const token = sessionStorage.getItem("hobbyhubToken")

  setLikeLoading(true)
  setLikeError("")

  try {
    const response = await fetch(
      `/api/posts/${post.id}/like`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          liked: !liked
        })
      }
    )

    if (!response.ok) {
      throw new Error("Failed to update like")
    }

    const data = await response.json()

    setLiked(data.liked)
    setLikes(data.likes)
  } catch {
    setLikeError("Unable to update like")
  } finally {
    setLikeLoading(false)
  }
}

  async function handleComment() {
  if (commentText.trim() === "") {
    return
  }

  const token = sessionStorage.getItem("hobbyhubToken")
  setCommentError("")

  try {
    const response = await fetch(
      `/api/posts/${post.id}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          text: commentText
        })
      }
    )

    if (!response.ok) {
      throw new Error("Failed to add comment")
    }

    const data = await response.json()

    setComments(data)
    setCommentText("")
  } catch {
    setCommentError("Unable to post comment")
  }
}
  
  return (
    <div className="post">
      <div className="post-user">
        <div>
          <strong>{post.username}</strong>
          <p>{post.time}</p>
        </div>
        {post.canDelete && onDelete && (
          <div
            className="post-menu"
            onBlur={event => {
              const focusInsideMenu = event.currentTarget.contains(event.relatedTarget)
              if (!focusInsideMenu) setShowMenu(false)
            }}
            onKeyDown={event => {
              if (event.key === "Escape") setShowMenu(false)
            }}
          >
            <button
              type="button"
              aria-label="Post options"
              aria-expanded={showMenu}
              onClick={() => setShowMenu(!showMenu)}
              disabled={deleting}
            >
              ⋯
            </button>
            {showMenu && (
              <button type="button" className="post-delete" onClick={handleDelete}>
                Delete Post
              </button>
            )}
          </div>
        )}
      </div>

      {post.image && <img className="post-image" src={post.image} alt="post" />}

      <p className="post-caption">{post.caption}</p>

      {/^[1-9]\d*$/.test(post.linkedEvent) && (
        <Link
          className="discover-button"
          to={`/events/${post.linkedEvent}`}
          state={{ from: pathname }}
        >
          View event
        </Link>
      )}

      <div className="post-actions">
        <button
          type="button"
          className={liked ? "like-button liked" : "like-button"}
          onClick={handleLike}
          disabled={likeLoading}
        >
          {liked ? "Liked" : "Like"} ({likes})
        </button>

        <button
          type="button"
          className="comment-button"
          aria-expanded={showComments}
          onClick={() => setShowComments(previous => !previous)}
        >
          {showComments ? "Hide comments" : "Add comment..."}
          {" "}({comments.length})
        </button>
        
        {!post.canDelete && typeof post.following === "boolean" && (
          <button type="button" onClick={handleFollow} disabled={followLoading}>
            {post.following ? "Unfollow" : "Follow"}
          </button>
        )}
      </div>

      {deleteError && <p role="alert">{deleteError}</p>}
      {followError && <p role="alert">{followError}</p>}
      {likeError && <p>{likeError}</p>}

      {showComments && (
  <div className="comments-section">

    {comments.map((comment) => (
      <div className="post-comment" key={comment._id}>
        <strong>{comment.username}</strong>
        <span>{comment.text}</span>
      </div>
    ))}

    <div className="comment-input">
      <input
        type="text"
        placeholder="Write a comment..."
        value={commentText}
        onChange={(e) => setCommentText(e.target.value)}
        autoFocus
      />

      <button
        type="button"
        onClick={handleComment}
        disabled={!commentText.trim()}
      >
          Post
      </button>
    </div>

    {commentError && <p>{commentError}</p>}

  </div>
)}
    </div>
  )
}

export default Post
