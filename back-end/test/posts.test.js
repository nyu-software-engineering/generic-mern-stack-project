import { expect } from "chai"
import request from "supertest"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import app from "../app.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

describe("Post and Following API tests", function () {
  let token
  let user
  let previousSecret

  before(async function () {
    previousSecret = process.env.JWT_SECRET
    process.env.JWT_SECRET = "test-only-secret"

    await mongoose.connect(process.env.MONGODB_URI, { dbName: "posts_test" })

    const creator = await User.create({
      username: "creator",
      email: "creator@example.com",
      name: "Test Creator",
      passwordHash: "testhash"
    })

    user = await User.create({
      username: "testuser",
      email: "test@example.com",
      name: "Test User",
      passwordHash: "testhash",
      following: [creator._id]
    })

    token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: "HS256" }
    )

    await Post.create({
      username: "creator",
      caption: "Testing pottery",
      image: ""
    })

    await Post.create({
      username: "otheruser",
      caption: "Testing climbing",
      image: ""
    })
  })

  after(async function () {
    try {
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    } finally {
      if (previousSecret === undefined) {
        delete process.env.JWT_SECRET
      } else {
        process.env.JWT_SECRET = previousSecret
      }
    }
  })

  describe("Feed tests", () => {

    it("should return a successful response", async () => {
      const response = await request(app)
        .get("/api/posts")

      expect(response.status).to.equal(200)
    })

    it("should return posts from the database", async () => {
      const response = await request(app)
        .get("/api/posts")

      expect(response.body).to.be.an("array")
      expect(response.body.length).to.be.greaterThan(0)
    })

    it("should return post information", async () => {
      const response = await request(app)
        .get("/api/posts")

      expect(response.body[0]).to.have.property("id")
      expect(response.body[0]).to.have.property("username")
      expect(response.body[0]).to.have.property("caption")
    })

  })

  describe("Following tests", () => {

    it("should return a successful response", async () => {
      const response = await request(app)
        .get("/api/following")
        .set("Authorization", `Bearer ${token}`)

      expect(response.status).to.equal(200)
    })

    it("should only return followed users' posts", async () => {
      const response = await request(app)
        .get("/api/following")
        .set("Authorization", `Bearer ${token}`)

      expect(response.body.posts.length).to.equal(1)
      expect(response.body.posts[0].username)
        .to.equal("creator")
    })

    it("should return creator updates", async () => {
      const response = await request(app)
        .get("/api/following")
        .set("Authorization", `Bearer ${token}`)

      expect(response.body.updates).to.be.an("array")
      expect(response.body.updates[0].message)
        .to.equal("Testing pottery")
    })

    it("should reject unauthenticated requests", async () => {
      const response = await request(app)
        .get("/api/following")

      expect(response.status).to.equal(401)
    })

  })

  it("keeps searchable posts, likes and comments intact across follow changes", async () => {
    const auth = { Authorization: `Bearer ${token}` }
    const update = following => request(app).patch("/api/following").set(auth)
      .send({ username: "creator", following }).expect(200)
    const search = () => request(app).get("/api/posts?search=pottery").set(auth).expect(200)
    const post = (await search()).body[0]
    expect(post.following).to.equal(true)
    await request(app).patch(`/api/posts/${post.id}/like`).set(auth).send({ liked: true }).expect(200)
    await request(app).post(`/api/posts/${post.id}/comments`).set(auth).send({ text: "Hello" }).expect(201)

    await update(false)
    const empty = await request(app).get("/api/following").set(auth).expect(200)
    expect(empty.body).to.deep.equal({ posts: [], updates: [] })
    expect((await search()).body[0].following).to.equal(false)

    await update(true)
    const result = await request(app).get("/api/following?search=pottery").set(auth).expect(200)
    expect(result.body.posts[0]).to.include({ id: post.id, liked: true, likes: 1 })
    expect(result.body.posts[0].comments[0].text).to.equal("Hello")
    expect((await search()).body[0].following).to.equal(true)
  })

  describe("Create Post tests", () => {

    it("should successfully create a post", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({
          caption: "Testing a new post",
          image: ""
        })

      expect(response.status).to.equal(201)
      expect(response.body.username).to.equal("testuser")
    })

    it("should save the post in MongoDB", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({
          caption: "Testing database storage",
          image: ""
        })

      expect(response.status).to.equal(201)

      const savedPost = await Post.findById(response.body.id)

      expect(savedPost).to.exist
      expect(savedPost.caption)
        .to.equal("Testing database storage")
    })

    it("should save linked event information", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({
          caption: "Pottery event",
          linkedEvent: "pottery"
        })

      expect(response.status).to.equal(201)

      const savedPost = await Post.findById(response.body.id)
      expect(savedPost.linkedEvent).to.equal("pottery")
    })

    it("should reject an empty caption", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({ caption: "" })

      expect(response.status).to.equal(400)
    })

    it("should reject an invalid caption type", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({ caption: 123 })

      expect(response.status).to.equal(400)
    })

    it("should reject an invalid image type", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({
          caption: "Testing image",
          image: 123
        })

      expect(response.status).to.equal(400)
    })

    it("should reject an invalid linked event", async () => {
      const response = await request(app)
        .post("/api/posts")
        .set("Authorization", `Bearer ${token}`)
        .send({
          caption: "Testing event",
          linkedEvent: 123
        })

      expect(response.status).to.equal(400)
    })

    it("should reject unauthenticated post creation", async () => {
      const response = await request(app)
        .post("/api/posts")
        .send({ caption: "Testing authentication" })

      expect(response.status).to.equal(401)
    })

  })

  it("only allows the authenticated author to delete a post", async () => {
    const auth = { Authorization: `Bearer ${token}` }
    const other = await User.findOne({ username: "creator" })
    const otherToken = jwt.sign({ userId: other.id }, process.env.JWT_SECRET)
    const created = await request(app).post("/api/posts").set(auth)
      .send({ caption: "Delete me", author: other.id }).expect(201)
    const url = `/api/posts/${created.body.id}`
    const feed = await request(app).get("/api/posts?search=Delete").set(auth).expect(200)
    expect(feed.body[0].canDelete).to.equal(true)

    await request(app).delete(url).expect(401)
    await request(app).delete(url).set("Authorization", `Bearer ${otherToken}`).expect(404)
    await request(app).delete(url).set(auth).expect(200)
    expect(await Post.findById(created.body.id)).to.equal(null)
  })

  it("does not grant deletion by username alone", async () => {
    const legacy = await Post.create({ username: user.username, caption: "Older post" })
    await request(app).delete(`/api/posts/${legacy.id}`)
      .set("Authorization", `Bearer ${token}`).expect(404)
    expect(await Post.findById(legacy.id)).to.exist
  })

  describe("Comment tests", () => {

  it("should save a comment to a post", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing comments"
    })

    const response = await request(app)
      .post(`/api/posts/${post.id}/comments`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Great post!" })

    expect(response.status).to.equal(201)

    const savedPost = await Post.findById(post.id)

    expect(savedPost.comments[0].text)
      .to.equal("Great post!")

    expect(savedPost.comments[0].username)
      .to.equal("testuser")
  })

  it("should reject an empty comment", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing validation"
    })

    const response = await request(app)
      .post(`/api/posts/${post.id}/comments`)
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "" })

    expect(response.status).to.equal(400)
  })

  it("should reject unauthenticated comments", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing authentication"
    })

    const response = await request(app)
      .post(`/api/posts/${post.id}/comments`)
      .send({ text: "Testing comment" })

    expect(response.status).to.equal(401)
  })

  it("should return saved comments in the feed", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing saved comments",
      comments: [{
        username: "testuser",
        text: "Looks fun!"
      }]
    })

    const response = await request(app)
      .get("/api/posts")

    const savedPost = response.body.find(
      (item) => item.id === post.id
    )

    expect(response.status).to.equal(200)
    expect(savedPost.comments[0].text)
      .to.equal("Looks fun!")
  })

})

describe("Like tests", () => {
  it("should like a post", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing likes"
    })

    const response = await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .set("Authorization", `Bearer ${token}`)
      .send({ liked: true })

    expect(response.status).to.equal(200)
    expect(response.body.liked).to.equal(true)
    expect(response.body.likes).to.equal(1)
  })

  it("should save likes in MongoDB", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing saved likes"
    })

    await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .set("Authorization", `Bearer ${token}`)
      .send({ liked: true })

    const savedPost = await Post.findById(post.id)

    expect(savedPost.likedBy.length).to.equal(1)
  })

  it("should unlike a post", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing unlike"
    })

    await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .set("Authorization", `Bearer ${token}`)
      .send({ liked: true })

    const response = await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .set("Authorization", `Bearer ${token}`)
      .send({ liked: false })

    expect(response.status).to.equal(200)
    expect(response.body.liked).to.equal(false)
    expect(response.body.likes).to.equal(0)
  })

  it("should prevent duplicate likes", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing duplicate likes"
    })

    await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .set("Authorization", `Bearer ${token}`)
      .send({ liked: true })

    const response = await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .set("Authorization", `Bearer ${token}`)
      .send({ liked: true })

    expect(response.body.likes).to.equal(1)
  })

  it("should reject unauthenticated likes", async () => {
    const post = await Post.create({
      username: "creator",
      caption: "Testing authentication"
    })

    const response = await request(app)
      .patch(`/api/posts/${post.id}/like`)
      .send({ liked: true })

    expect(response.status).to.equal(401)
  })
})

describe("Search tests", () => {
  it("should search posts by caption", async () => {
    await Post.create({
      username: "creator",
      caption: "Pottery workshop"
    })

    const response = await request(app)
      .get("/api/posts?search=pottery")

    expect(response.status).to.equal(200)
    expect(response.body.length).to.be.greaterThan(0)

    response.body.forEach((post) => {
      expect(
        post.caption.toLowerCase().includes("pottery") ||
        post.username.toLowerCase().includes("pottery")
      ).to.equal(true)
    })
  })

  it("should search posts by username", async () => {
    await Post.create({
      username: "searchcreator",
      caption: "Testing search"
    })

    const response = await request(app)
      .get("/api/posts?search=searchcreator")

    expect(response.status).to.equal(200)
    expect(response.body.length).to.be.greaterThan(0)
    expect(response.body[0].username)
      .to.equal("searchcreator")
  })

  it("should return no posts for an unmatched search", async () => {
    const response = await request(app)
      .get("/api/posts?search=zzznomatchzzz")

    expect(response.status).to.equal(200)
    expect(response.body.length).to.equal(0)
  })

  it("should search following posts", async () => {
    const response = await request(app)
      .get("/api/following?search=zzznomatchzzz")
      .set("Authorization", `Bearer ${token}`)

    expect(response.status).to.equal(200)
    expect(response.body.posts.length).to.equal(0)
  })
})

})
