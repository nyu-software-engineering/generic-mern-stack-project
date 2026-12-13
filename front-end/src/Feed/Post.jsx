import { useState } from "react"

function Post({ post }) {
  const [liked, setLiked] = useState(false)
  const [comments, setComments] = useState(post.comments || [])
  const [commentText, setCommentText] = useState("")
  const [showComments, setShowComments] = useState(false)
  const [commentError, setCommentError] = useState("")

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
          className={liked ? "like-button liked" : "like-button"}
          onClick={() => setLiked(!liked)}
        >
          {liked ? "Liked" : "Like"}
        </button>

        <button
          className="comment-button"
          onClick={() => setShowComments(!showComments)}
        >
          Add comment... ({comments.length})
        </button>
        
      </div>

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
      />

      <button onClick={handleComment}>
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