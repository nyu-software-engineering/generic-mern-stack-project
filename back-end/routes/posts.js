import express from "express"
import Post from "../models/Post.js"
import User from "../models/User.js"
import requireAuth from "../middleware/requireAuth.js"
import multer from "multer"
import path from "node:path"

const router = express.Router()

const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads/",
    filename: (req, file, cb) => {
      const extension = path.extname(file.originalname).toLowerCase()
      const filename = `post-${Date.now()}-${Math.random().toString(36).slice(2)}${extension}`
      cb(null, filename)
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error("Only JPG, PNG, and WebP images are allowed"))
    }
  }
})

const uploadPostImage = (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message })
    }
    next()
  })
}

function formatPost(post, userId) {
  const likedBy = post.likedBy || []
  const data = post.toObject()

  delete data.likedBy
  delete data.author

  return {
    ...data,
    canDelete: Boolean(userId && post.author?.equals(userId)),
    id: post._id.toString(),
    time: post.createdAt.toLocaleString(),
    liked: likedBy.some(
      id => id.toString() === userId
    ),
    likes: likedBy.length
  }
}

router.get("/", (req, res, next) => {
  if (req.headers.authorization) {
    return requireAuth(req, res, next)
  }

  next()
}, async (req, res) => {
  try {
    const search = req.query.search || ""

    if (typeof search !== "string" || search.length > 100) {
      return res.status(400).json({
        error: "Invalid search"
      })
    }

    const safeSearch = search.trim().replace(
      /[.*+?^${}()|[\]\\]/g, "\\$&"
    )

    const filter = safeSearch ? {
      $or: [
        { username: { $regex: safeSearch, $options: "i" } },
        { caption: { $regex: safeSearch, $options: "i" } }
      ]
    } : {}

    const posts = await Post.find(filter)
      .select("+author")
      .sort({ createdAt: -1 })

    const feed = posts.map(post => formatPost(post, req.user?.userId))
    if (req.user) {
      const viewer = await User.findById(req.user.userId).select("following")
      if (!viewer) return res.status(401).json({ error: "User not found" })

      const authors = await User.find({
        username: { $in: posts.map(post => post.username) },
        _id: { $ne: viewer._id },
        $or: [{ privacy: "public" }, { _id: { $in: viewer.following } }]
      }).select("username")

      const followStatus = new Map()
      for (const author of authors) {
        followStatus.set(author.username, viewer.following.includes(author._id))
      }

      for (const post of feed) {
        post.following = followStatus.get(post.username)
      }
    }
    res.json(feed)
  } catch (error) {
    res.status(500).json({
      error: "Error loading posts"
    })
  }
})

router.post("/", requireAuth, uploadPostImage, async (req, res) => {
  const { caption, linkedEvent } = req.body || {}

  const image = req.file
    ? `/uploads/${req.file.filename}`
    : req.body?.image

  if (typeof caption !== "string" || caption.trim() === "") {
    return res.status(400).json({
      error: "Caption is required"
    })
  }

  if (image !== undefined && typeof image !== "string") {
    return res.status(400).json({
      error: "Invalid image"
    })
  }

  if (
    linkedEvent !== undefined &&
    linkedEvent !== null &&
    typeof linkedEvent !== "string"
  ) {
    return res.status(400).json({
      error: "Invalid linked event"
    })
  }

  try {
    const user = await User.findById(req.user.userId)

    if (!user) {
      return res.status(401).json({
        error: "User not found"
      })
    }

    const newPost = new Post({
      author: user._id,
      username: user.username,
      caption: caption.trim(),
      image: image || "",
      linkedEvent: linkedEvent || null,
      liked: false
    })

    await newPost.save()

    res.status(201).json(formatPost(newPost, req.user.userId))
  } catch (error) {
    res.status(500).json({
      error: "Error creating post"
    })
  }
})

router.delete("/:id", requireAuth, async (req, res) => {
  if (!req.user.userId) {
    return res.status(401).json({ error: "User not found" })
  }
  if (!/^[a-fA-F0-9]{24}$/.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid post ID" })
  }

  try {
    const result = await Post.deleteOne({
      _id: req.params.id,
      author: req.user.userId
    })
    if (!result.deletedCount) {
      return res.status(404).json({ error: "Post not found" })
    }
    res.json({ deleted: true })
  } catch (error) {
    res.status(500).json({ error: "Unable to delete post" })
  }
})

router.post("/:id/comments", requireAuth, async (req, res) => {
  const { text } = req.body || {}

  if (typeof text !== "string" || text.trim() === "") {
    return res.status(400).json({
      error: "Comment is required"
    })
  }

  if (!/^[a-fA-F0-9]{24}$/.test(req.params.id)) {
    return res.status(400).json({
      error: "Invalid post ID"
    })
  }

  try {
    const user = await User.findById(req.user.userId)

    if (!user) {
      return res.status(401).json({
        error: "User not found"
      })
    }

    const post = await Post.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          comments: {
            username: user.username,
            text: text.trim()
          }
        }
      },
      { new: true, runValidators: true }
    )

    if (!post) {
      return res.status(404).json({
        error: "Post not found"
      })
    }

    res.status(201).json(post.comments)
  } catch (error) {
    res.status(500).json({
      error: "Error adding comment"
    })
  }
})

router.patch("/:id/like", requireAuth, async (req, res) => {
  const { liked } = req.body || {}

  if (typeof liked !== "boolean") {
    return res.status(400).json({
      error: "Invalid like value"
    })
  }

  if (!/^[a-fA-F0-9]{24}$/.test(req.params.id)) {
    return res.status(400).json({
      error: "Invalid post ID"
    })
  }

  try {
    const user = await User.findById(req.user.userId)

    if (!user) {
      return res.status(401).json({
        error: "User not found"
      })
    }

    const update = liked
      ? { $addToSet: { likedBy: user._id } }
      : { $pull: { likedBy: user._id } }

    const post = await Post.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true }
    )

    if (!post) {
      return res.status(404).json({
        error: "Post not found"
      })
    }

    res.json({
      liked: post.likedBy.some(
        id => id.toString() === user.id
      ),
      likes: post.likedBy.length
    })
  } catch (error) {
    res.status(500).json({
      error: "Error updating like"
    })
  }
})

export default router
