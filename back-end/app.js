import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import mongoose from 'mongoose'
import './db.js'

const app = express()
const mockDataPath = path.join(import.meta.dirname, 'mock', 'mockData.json')
const users = mongoose.model('user')
const profiles = mongoose.model('profile')
const posts = mongoose.model('post')
const conversations = mongoose.model('conversation')
const resolvedPosts = mongoose.model('resolvedPost')
const messages = mongoose.model('message')
const notifications = mongoose.model('notification')

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())
app.use('/uploads', express.static('public/uploads'))

// mock data for now, until the database is set up next sprint
app.get('/api/mockData', (req, res) => {
    const data = JSON.parse(fs.readFileSync(mockDataPath, 'utf8'))
    res.json(data)
})

//So that data can persist between sessions
const updateMockData = (item, newData) => {
    const data = JSON.parse(fs.readFileSync(mockDataPath, 'utf8'))
    data[item] = newData
    fs.writeFileSync(mockDataPath, JSON.stringify(data, null, 2))
}

// taken from express lecture notes
// enable file uploads saved to disk in a directory named 'public/uploads'
// creates functions storage.getDestination and storage.getFilename
export const storage = multer.diskStorage({
    // saves uploaded files into directory public/uploads
    destination: function (req, file, cb) {
        cb(null, 'public/uploads')
    },
    // creates filename based on current time
    filename: function (req, file, cb) {
        cb(
            null,
            `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`
        )
    },
})

const upload = multer({ storage: storage })

// reset array to be used before each test to avoid post tests from affecting
// later tests in checking length of array
export const resetPosts = () => {
    posts = [
        {
            id: 'test1',
            email: 'test1@gmail.com',
            username: 'Carol C.',
            pfp: 'https://picsum.photos/200?random=2',
            category: 'lost',
            title: 'Lost Book',
            desc: 'Please help!',
            date: '2026-11-02',
            time: '',
            location: 'Bobst Library',
            includeBounty: false,
            bounty: '',
        },
        {
            id: '0',
            email: 'test0@gmail.com',
            username: 'Alice A.',
            pfp: 'https://picsum.photos/200?random=1',
            category: 'lost',
            title: 'Lost Wallet',
            desc: 'Has anyone seen my wallet?',
            date: '',
            time: '',
            location: 'Warren Weaver Hall, Rm. 109',
            image: '',
            includeBounty: false,
            bounty: '',
        },
    ]
    updateMockData('posts', posts)
}

//Current session user
let currentUser = null

// lets the tests pretend a user is logged in
export const setCurrentUser = (user) => {
    currentUser = user
}

//THIS NEEDS TO BE FIXED
app.get('/api/user', (req, res) => {
    res.json(JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).profile)
})

app.get('/api/posts', async (req, res) => {
    res.json(await posts.find())
})

app.post('/api/posts', upload.single('image'), (req, res) => {
    const {
        email,
        username,
        pfp,
        category,
        title,
        desc,
        date,
        time,
        location,
        includeBounty,
        bounty,
    } = req.body
    if (!title || !title.trim() || !desc || !desc.trim()) {
        return res
            .status(400)
            .json({ error: 'Title and description are required' })
    }
    if (includeBounty && (!bounty || !bounty.trim())) {
        return res
            .status(400)
            .json({ error: 'If including bounty, bounty is required' })
    }
    const newPost = {
        id: crypto.randomUUID(),
        email: currentUser.email,
        username: profile.name,
        pfp,
        category: category || 'lost',
        title: title.trim(),
        desc: desc.trim(),
        date,
        time,
        location,
        ...(req.file && { image: `/uploads/${req.file.filename}` }),
        includeBounty,
        bounty,
    }
    posts.insertOne(newPost)
    // successfully created new post
    res.status(201).json(newPost)
})

app.post('/api/posts/edit', upload.single('image'), async (req, res) => {
    const {
        id,
        email,
        username,
        pfp,
        category,
        title,
        desc,
        date,
        time,
        location,
        image,
        includeBounty,
        bounty,
    } = req.body
    if (!title || !title.trim() || !desc || !desc.trim()) {
        return res
            .status(400)
            .json({ error: 'Title and description are required' })
    }
    if (includeBounty && (!bounty || !bounty.trim())) {
        return res
            .status(400)
            .json({ error: 'If including bounty, bounty is required' })
    }
    const existing = await posts.findOne({ id: id })
    if (existing.length == 0) {
        return res
            .status(400)
            .json({ error: 'Trying to edit a non existing post' })
    }
    const targetPost = await posts.findOne({ id: id })
    const editedPost = {
        id: targetPost.id,
        email,
        username,
        pfp,
        category: category || 'lost',
        title: title.trim(),
        desc: desc.trim(),
        date,
        time,
        location,
        image: req.file ? `/uploads/${req.file.filename}` : image,
        includeBounty,
        bounty,
    }
    await posts.findOneAndReplace({ id: id }, editedPost)
    //posts[posts.indexOf(targetPost)] = editedPost
    // console.log(posts)
    //updateMockData('posts', posts)
    res.status(201).json(editedPost)
})

// used to resolve posts, i.e. delete from back-end... should also be used in the
// delete for edit posts
app.delete('/api/posts/:id', async (req, res) => {
    const id = req.params.id
    const existing = await posts.find({ id: id })
    //const index = posts.findIndex((post) => post.id === id)

    if (existing.length == 0) {
        return res.status(404).json({ error: 'Post id not found' })
    }
    posts.deleteOne({ id: id })
    //updateMockData('posts', posts)
    res.status(200).json({ message: 'success delete' })
})

// resolved posts start from the mock data and new ones are added when a post is resolved
//const resolvedPosts = JSON.parse(
//    fs.readFileSync(mockDataPath, 'utf8')
//).resolvedPosts

app.get('/api/posts/resolved', async (req, res) => {
    res.json(await resolvedPosts.find())
})

app.post('/api/posts/resolved', (req, res) => {
    const { email, title, category, location, date } = req.body
    if (!title || !category) {
        return res
            .status(400)
            .json({ error: 'Title and category are required' })
    }
    const post = { title, category, location: location || '', date: date || '' }
    resolvedPosts.insertOne(post)
    //resolvedPosts.unshift(post)
    res.status(201).json(post)
})

// Default profile
let profile = JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).profile

//use as a backup
app.get('/api/profile', (req, res) => {
    if (!currentUser) {
        return res.status(401).json({ error: 'You need to be logged in.' })
    }
    profile = currentUser.profile
    res.json(profile)
})
app.post('/api/profile/logout', upload.single('image'), (req, res) => {
    currentUser = null
    profile = null
    res.clearCookie('token')
    res.json(true)
})

//const users = JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).users

// JWT login: the token is saved in an httpOnly cookie so the browser sends it on every request
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me'

export const createToken = (email) =>
    jwt.sign({ email }, JWT_SECRET, { expiresIn: '1d' })

const sendToken = (res, email) => {
    res.cookie('token', createToken(email), {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
    })
}

// only lets the request through if it has a valid token
export const requireAuth = async (req, res, next) => {
    const token = req.cookies?.token
    if (!token) {
        return res.status(401).json({ error: 'You need to be logged in.' })
    }
    try {
        const { email } = jwt.verify(token, JWT_SECRET)
        const user = await users.findOne({ email: email })
        if (!user) {
            return res.status(401).json({ error: 'You need to be logged in.' })
        }
        req.user = user
        currentUser = user
        next()
    } catch {
        return res
            .status(401)
            .json({ error: 'Your session expired, please log in again.' })
    }
}

// lets the front-end check who is logged in
app.get('/api/account/me', requireAuth, (req, res) => {
    res.json({ email: req.user.email, profile: req.user.profile })
})

app.post('/api/profile', upload.single('image'), async (req, res) => {
    if (!currentUser) {
        return res.status(401).json({ error: 'You need to be logged in.' })
    }
    const { name, bio } = req.body
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Name is required' })
    }
    //const temp = currentUser
    const tempProfile = {
        name: name.trim(),
        bio: (bio || '').trim(),
        picture: req.file
            ? (req.file && { image: `/uploads/${req.file.filename}` }).image
            : temp.profile.picture,
        email: temp.email,
    }
    profile.replaceOne({ email: currentUser.email }, tempProfile)
    //users[currentUser] = temp;
    //updateMockData("users", users);
    //updateMockData('profile', temp.profile);
    //posts = JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).posts;
    //posts.
    ;(await posts.find({ email: currentUser.email })).forEach((post) => {
        post.username = currentUser.profile.name
        post.pfp = currentUser.profile.picture
    })
    //posts.forEach(post => {
    //    if (post.email === users[currentUser].email) {
    //        post.username = users[currentUser].profile.name;
    //        post.pfp = users[currentUser].profile.picture;
    //    }
    //})
    //updateMockData('posts', posts)
    //POTENTIALLY NEEDS LOOKING AT
    /*
    updateMockData('conversations', JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).conversations.map(convo => {
        if (convo.owners.includes(users[currentUser].email)) {
            const userIndex = convo.owners[0] === users[currentUser].email ? 0 : 1;
            convo.username[userIndex] = users[currentUser].profile.name;
            convo.pfp[userIndex] = users[currentUser].profile.picture;
        }
        return convo;
    }))
    */
    return res.json(profile)
})

export const resetNotifications = () => {
    notifications = [
        {
            id: '0',
            title: 'New message • Alice A.',
            description: 'Hey, did you find my wallet?',
            time: 'Today · 2:04 PM',
            read: false,
            link: 'Open Conversation',
            path: '/messages/0',
            pfp: 'https://picsum.photos/200?random=1',
        },
        {
            id: '2',
            title: 'New message • Bob B.',
            description: 'I think I found your keys!',
            time: 'Today · 1:35 PM',
            read: false,
            link: 'Open Conversation',
            path: '/messages/2',
            pfp: 'https://picsum.photos/200?random=3',
        },
    ]
    updateMockData('notifications', notifications)
}

app.get('/api/notifications', requireAuth, async (req, res) => {
    res.json(
        await notifications.find({ email: req.user.email }).sort({ _id: -1 })
    )
})

app.patch('/api/notifications/read-all', requireAuth, async (req, res) => {
    await notifications.updateMany({ email: req.user.email }, { read: true })
    res.json(
        await notifications.find({ email: req.user.email }).sort({ _id: -1 })
    )
})

app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
    const notification = await notifications.findOne({
        id: req.params.id,
        email: req.user.email,
    })
    if (!notification) {
        return res.status(404).json({ error: 'Notification not found' })
    }
    notification.read = true
    await notification.save()
    res.json(notification)
})

//let conversations = JSON.parse(
//    fs.readFileSync(mockDataPath, 'utf8')
//).conversations

export const resetConversations = () => {
    conversations = [
        {
            id: '0',
            postId: 0,
            email: 'test0@gmail.com',
            username: ['Alice A.', 'Tester'],
            pfp: [
                'https://picsum.photos/200?random=1',
                'https://picsum.photos/200?random=0',
            ],
            item: 'Lost Wallet',
            location: 'Warren Weaver Hall, Rm. 109',
            includeBounty: false,
            bounty: '',
            read: true,
            messages: [
                {
                    id: '1',
                    sender: 'test0@gmail.com',
                    text: 'Hey, did you find my wallet?',
                    time: '2:04 PM',
                },
            ],
            owners: ['test0@gmail.com', 'tester@gmail.com'],
        },
        {
            id: '2',
            postId: 1,
            email: 'test2@gmail.com',
            username: ['Bob B.', 'Tester'],
            pfp: [
                'https://picsum.photos/200?random=3',
                'https://picsum.photos/200?random=0',
            ],
            item: 'Lost Keys',
            location: 'Bobst Library',
            includeBounty: false,
            bounty: '',
            read: false,
            messages: [
                {
                    id: '2',
                    sender: 'test2@gmail.com',
                    text: 'I think I found your keys!',
                    time: '1:35 PM',
                },
            ],
            owners: ['test2@gmail.com', 'tester@gmail.com'],
        },
    ]
    updateMockData('conversations', conversations)
}

app.get('/api/conversations', requireAuth, async (req, res) => {
    //conversations = JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).conversations;
    const ownedConversations = await conversations.find({
        owners: { $in: [currentUser.email] },
    })
    console.log('HELP')
    const tempConvos = ownedConversations
    if (ownedConversations.length != 0) {
        for (const i in ownedConversations) {
            const c = ownedConversations[i]
            const temp = []
            if (c.messages) {
                for (const item in c.messages) {
                    temp.push(await messages.findOne({ _id: c.messages[item] }))
                }
            }
            console.log(temp)
            console.log('WHY NOT')
            tempConvos[i].messages = temp
        }
    }
    console.log(tempConvos)
    console.log('HERE')
    //const ownedConversations = conversations.filter(
    //    (c) =>
    //        currentUser && (c.owners ?? []).includes(String(currentUser.email))
    //)
    res.json(tempConvos)
})

app.get('/api/conversations/:id', async (req, res) => {
    const convo = await conversations.find({ id: req.params.id })
    //const convo = conversations.find((c) => String(c.id) === req.params.id)
    if (!convo) {
        return res.status(404).json({ error: 'Conversation not found' })
    }
    res.json(convo)
})

// starts a chat about a post or returns the chat that already exists for that post
app.post('/api/conversations', async (req, res) => {
    const {
        postId,
        email,
        username,
        pfp,
        item,
        location,
        includeBounty,
        bounty,
    } = req.body
    if (postId === undefined || postId === null || postId === '') {
        return res.status(400).json({ error: 'Post id is required' })
    }
    const existing = await conversations.findOne({
        id: postId,
        owners: { $in: [currentUser.email] },
    })
    //temp fix
    const post = await posts.findOne({ id: postId })
    //const existing = conversations.find(
    //    (c) =>
    //        String(c.postId) === String(postId) &&
    //        (c.owners ?? []).includes(String(currentUser?.email))
    //)
    if (existing) {
        return res.json(existing)
    }
    const convo = {
        id: crypto.randomUUID(),
        postId,
        email: email ?? '',
        owners: [post.email, currentUser?.email],
        username: username ?? 'Unknown',
        pfp: pfp ?? '',
        item: item ?? '',
        location: location ?? '',
        includeBounty: includeBounty ?? false,
        bounty: bounty ?? '',
        read: true,
        messages: [],
    }
    conversations.insertOne(convo)
    //conversations.unshift(convo)
    //updateMockData('conversations', conversations)
    res.status(201).json(convo)
})

app.patch('/api/conversations/:id/read', async (req, res) => {
    //const convo = conversations.find((c) => String(c.id) === req.params.id)
    const convo = await conversations.find({ id: req.params.id })
    if (!convo) {
        return res.status(404).json({ error: 'Conversation not found' })
    }
    const tempConvo = ownedConversations
    if (ownedConversations.length != 0) {
        for (const i in ownedConversations) {
            const c = ownedConversations[i]
            const temp = []
            if (c.messages) {
                for (const item in c.messages) {
                    temp.push(await messages.findOne({ _id: c.messages[item] }))
                }
            }
            console.log(temp)
            console.log('WHY NOT')
            tempConvo[i].messages = temp
        }
    }
    convo.splice(0, convo.length, ...tempConvo)
    console.log(convo)
    console.log('message here')
    convo.read = true
    console.log(convo)
    //THIS IS LOCAL FIX LATER
    res.json(convo)
})

app.post(
    '/api/conversations/:id/messages',
    upload.single('image'),
    async (req, res) => {
        const convo = await conversations.findOne({ id: req.params.id })
        //const convo = conversations.find((c) => String(c.id) === req.params.id)
        //const index = conversations.findIndex(
        //    (c) => String(c.id) === req.params.id
        //)
        if (!convo) {
            return res.status(404).json({ error: 'Conversation not found' })
        }
        const { text, sender } = req.body
        if (typeof text !== 'string' || !text.trim()) {
            return res.status(400).json({ error: 'Message text is required' })
        }
        const yours = convo.owners.indexOf(currentUser.email)
        const other = 1 - yours
        const message = {
            id: crypto.randomUUID(),
            sender:
                sender === currentUser.email
                    ? currentUser.email
                    : convo.owners[other],
            text: text.trim(),
            image: req.file
                ? (req.file && { image: `/uploads/${req.file.filename}` }).image
                : null,
            time: new Date().toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
            }),
            createdAt: new Date().toISOString(),
        }
        // console.log(message)
        console.log(convo)
        const sentMessage = await messages.insertOne(message)
        console.log(sentMessage)
        await conversations.updateOne(
            { id: req.params.id },
            { $push: { messages: sentMessage._id } }
        )
        //convo.messages.push(message)
        //convo.read = message.sender === currentUser.email
        //I have no idea what's happening here ngl
        if (message.sender !== currentUser.email) {
            notifications.unshift({
                id: crypto.randomUUID(),
                email: recipientEmail,
                title: `New message • ${convo.username[senderIndex] ?? ''}`,
                description: `About ${convo.item}: ${message.text}`,
                time: new Date().toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                }),
                read: false,
                link: 'Open Conversation',
                path: `/messages/${convo.id}`,
                pfp: convo.pfp[senderIndex] ?? '',
            })
        }
        //conversations.replaceOne({id: req.params.id}, convo)
        //conversations[index] = convo
        //updateMockData('conversations', conversations)
        res.status(201).json(message)
    }
)

// mock password kept in memory until real accounts are set up with the database
//let password = 'password123'

//User testing. Using salting and hasing methods learned in AIT

const generateHash = async (password) => {
    const salt = await bcrypt.genSalt(10)
    const hash = await bcrypt.hash(password, salt)
    return hash
}

const checkPassword = async (password, hash) => {
    const passCheck = await bcrypt.compare(password, hash)
    return passCheck
}

app.post('/api/account/password', async (req, res) => {
    //This do be broken
    const { currentPassword, newPassword } = req.body
    if (!currentUser) {
        return res.status(401).json({
            error: 'You need to be logged in to change your password.',
        })
    }
    // stored passwords are hashed, so compare with bcrypt instead of ===
    const correct = await checkPassword(
        currentPassword || '',
        currentUser.password
    )
    if (!correct) {
        return res.status(401).json({ error: 'Current password is incorrect.' })
    }
    if (!newPassword || newPassword.length < 8) {
        return res
            .status(400)
            .json({ error: 'New password must be at least 8 characters.' })
    }
    if (newPassword === currentPassword) {
        return res.status(400).json({
            error: 'New password must be different from your current one.',
        })
    }
    currentUser.password = await generateHash(newPassword)
    //users.updateOne()
    updateMockData('users', users)
    res.json({ message: 'Password updated' })
})

app.get('/api/profile/security/:email', async (req, res) => {
    const existing = await users.find({ email: req.params.email })
    //const existing = users.some((u) => String(u.email) === req.params.email)
    if (existing.length == 0) {
        return res
            .status(401)
            .json({ error: 'Account with email does not exists.' })
    }
    const user = await users.find({ email: req.params.email })
    //const user = users.find((u) => String(u.email) === req.params.email)
    res.json(user.securityQuestion)
})

//To be assigned to a profile by default
const defaultProfile = {
    name: 'Username A',
    bio: 'Lorem ipsum dolor sit amet',
    picture: 'https://picsum.photos/200?random=0',
}

app.post('/api/account/create', async (req, res) => {
    const { fullName, email, password, securityQuestion, securityAnswer } =
        req.body
    const existing = await users.find({ email: email })
    console.log(existing)
    //const existing = users.some((u) => String(u.email) === email)
    if (existing.length != 0) {
        return res
            .status(401)
            .json({ error: 'Account with email already exists.' })
    }
    const hash = await generateHash(password)
    const hash2 = await generateHash(securityAnswer)
    const baseProfile = {
        ...defaultProfile,
        email: email,
    }
    const tempProfile = profiles.insertOne(baseProfile)
    const newUser = {
        fullName: fullName,
        email: email,
        password: hash,
        securityQuestion: securityQuestion,
        securityAnswer: hash2,
        profile: tempProfile.insertedId,
    }
    users.insertOne(newUser)
    //users.push(newUser)
    //updateMockData('users', users)
    currentUser = newUser
    profile = baseProfile
    updateMockData('profile', newUser.profile)
    sendToken(res, email)
    res.json({ message: 'Account created' })
})

app.post('/api/account/login', async (req, res) => {
    //NEEDS ATTENTION
    const { email, password } = req.body
    const existing = await users.find({ email: email })
    if (existing.length == 0) {
        return res
            .status(400)
            .json({ error: 'Account with email address does not exist.' })
    }
    const user = await users.findOne({ email: email })
    const checkPass = await checkPassword(password, user.password)
    if (!checkPass) {
        return res.status(401).json({ error: 'Password is incorrect' })
    }
    currentUser = user
    profile = await profiles.findOne({ email: email })
    updateMockData('profile', profile)
    sendToken(res, email)
    res.json({ message: 'Logged in' })
})

app.post('/api/account/recovery', async (req, res) => {
    const { email, answer, password } = req.body
    const existing = await users.find({ email: email })
    //const existing = users.some((u) => String(u.email) === email)
    if (existing.length == 0) {
        return res
            .status(400)
            .json({ error: 'Account with email address does not exist.' })
    }
    const user = await users.findOne({ email: email })
    const checkPass = await checkPassword(answer, user['securityAnswer'])
    if (!checkPass) {
        return res.status(401).json({ error: 'Password is incorrect' })
    }
    const hash = await generateHash(password)
    const modification = user
    modification['password'] = hash
    users.updateOne({ email: email }, { $set: { password: hash } })
    //users[user] = modification
    //updateMockData('users', users)
    res.json({ message: 'Logged in' })
})

app.post('/api/account/exists', (req, res) => {
    res.json({ message: 'Password updated' })
})

export default app
