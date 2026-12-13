import { useState, useEffect } from "react"

function Post({ post }) {
  const [liked, setLiked] = useState(post.liked || false)
  const [likes, setLikes] = useState(post.likes || 0)
  const [likeError, setLikeError] = useState("")
  const [likeLoading, setLikeLoading] = useState(false)
  const [comments, setComments] = useState(post.comments || [])
  const [commentText, setCommentText] = useState("")
  const [showComments, setShowComments] = useState(false)
  const [commentError, setCommentError] = useState("")

  useEffect(() => {
  setLiked(post.liked || false)
  setLikes(post.likes || 0)
  setComments(post.comments || [])
}, [post])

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
  } catch (error) {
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
  } catch (error) {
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
      </div>

      <img
        className="post-image"
        src={post.image}
        alt="post"
      />

      <p className="post-caption">{post.caption}</p>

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
        
      </div>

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