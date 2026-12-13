import express from "express"
import Post from "../models/Post.js"
import User from "../models/User.js"
import requireAuth from "../middleware/requireAuth.js"

const router = express.Router()

router.get("/", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .populate("following", "username")

    if (!user) {
      return res.status(401).json({
        error: "User not found"
      })
    }

    const usernames = user.following.map(
      (person) => person.username
    )

    const search = req.query.search || ""

    if (typeof search !== "string" || search.length > 100) {
      return res.status(400).json({
        error: "Invalid search"
      })
    }

    const safeSearch = search.trim().replace(
      /[.*+?^${}()|[\]\\]/g, "\\$&"
    )

    const filter = {
      username: { $in: usernames }
    }

    if (safeSearch) {
      filter.$or = [
        { username: { $regex: safeSearch, $options: "i" } },
        { caption: { $regex: safeSearch, $options: "i" } }
      ]
    }

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })

    const formattedPosts = posts.map((post) => {
      const data = post.toObject()
      const likedBy = post.likedBy || []

      delete data.likedBy

      return {
        ...data,
        id: post._id.toString(),
        time: post.createdAt.toLocaleString(),
        liked: likedBy.some(
          (id) => id.toString() === user.id
        ),
        likes: likedBy.length
      }
    })

    const recentPosts = await Post.find({
      username: { $in: usernames }
    }).sort({ createdAt: -1 }).limit(5)

    const updates = recentPosts.map((post) => ({
      id: post._id.toString(),
      username: post.username,
      message: post.caption
    }))

    res.json({
      updates: updates,
      posts: formattedPosts
    })

  } catch (error) {
    res.status(500).json({
      error: "Error loading following"
    })
  }
})

export default router