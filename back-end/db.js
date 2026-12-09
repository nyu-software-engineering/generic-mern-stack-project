import mongoose, { mongo } from 'mongoose'

// server.js should call this once the routes use the database
// tests connect to their own in-memory database instead (see test/helpers.js)
//export const connectDb = (uri = process.env.MONGODB_URI) => mongoose.connect(uri)
mongoose.connect(process.env.MONGODB_URI)

const userSchema = new mongoose.Schema({
    fullName: String,
    email: String,
    password: String,
    securityQuestion: String,
    securityAnswer: String,
    profile: [{ type: mongoose.Schema.Types.ObjectId, ref: 'profiles' }],
})

const profileSchema = new mongoose.Schema({
    name: String,
    bio: String,
    picture: String,
    email: String,
})

const postSchema = new mongoose.Schema({
    id: String,
    email: String,
    username: String,
    pfp: String,
    category: String,
    title: String,
    desc: String,
    date: String,
    time: String,
    location: String,
    includeBounty: Boolean,
    bounty: Number,
})

const conversationSchema = new mongoose.Schema({
    id: String,
    postId: String,
    email: String,
    username: [String],
    pfp: [String],
    item: String,
    location: String,
    includeBounty: Boolean,
    bounty: String,
    read: Boolean,
    messages: [{ type: mongoose.Schema.Types.ObjectId, ref: 'message' }],
    owners: [String],
})

const messageSchema = new mongoose.Schema({
    id: String,
    sender: String,
    text: String,
    time: String,
})

const notificationSchema = new mongoose.Schema({
    id: String,
    email: String,
    title: String,
    description: String,
    time: String,
    read: Boolean,
    link: String,
    path: String,
    pfp: String,
})

const resolvedPostSchema = new mongoose.Schema({
    email: String,
    title: String,
    category: String,
    location: String,
    date: String,
})

mongoose.model('user', userSchema)
mongoose.model('profile', profileSchema)
mongoose.model('post', postSchema)
mongoose.model('conversation', conversationSchema)
mongoose.model('notification', notificationSchema)
mongoose.model('message', messageSchema)
mongoose.model('resolvedPost', resolvedPostSchema)
