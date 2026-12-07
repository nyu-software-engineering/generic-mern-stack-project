import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import Conversation from "../models/Conversation.js";

const router = express.Router();

fs.mkdirSync("public/uploads/documents", { recursive: true });

const documentUpload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, "public/uploads/documents"),
        filename: (req, file, cb) => {
            const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
            cb(null, `${uniqueName}${path.extname(file.originalname)}`);
        }
    })
});

router.get("/", async (req, res) => {
    const userConvos = await Conversation.find({
        $or: [{ userOne: req.userId }, { userTwo: req.userId }]
    })

    return res.json(userConvos)
})

router.get("/:conversationId/messages", async (req, res) => {
    const convo = await Conversation.findOne({ conversationId: req.params.conversationId })

    if (convo){
        return res.json(convo)
    }

    return res.status(404).send("Did not find conversation with this ID")
})


router.post("/", async (req, res) => {
    const body = req.body

    if (!req.body.userOne){
        return res.status(400).send("Missing user one parameter")
    }

    if (!req.body.userTwo){
        return res.status(400).send("Missing user two parameter")
    }

    const newId = await Conversation.countDocuments() + 1
    const newConvo = await Conversation.create({
        conversationId: newId,
        userOne: body.userOne,
        userTwo: body.userTwo,
        messages: []
    })

    res.json(newConvo)
})

router.post("/:conversationId/messages", async (req, res) => {
    if (!req.body.sender || !req.body.content){
        return res.status(404).send("Field missing")
    }

    const senderId = req.body.sender
    const convo = await Conversation.findOne({ conversationId: req.params.conversationId })

    if (!convo){
        return res.status(404).send("Conversation Id not found")
    }

    if (senderId != convo.userOne && senderId != convo.userTwo){
        return res.status(403).send("Not allowed to access this conversation")
    }

    const newMessage = {
        sender: senderId,
        date: new Date(),
        content: req.body.content,
        userOneRead: senderId == convo.userOne,
        userTwoRead: senderId == convo.userTwo
    }

    convo.messages.push(newMessage)
    await convo.save()

    return res.json(newMessage)
});

router.post("/:conversationId/documents", documentUpload.single("document"), async (req, res) => {
    const conversation = await Conversation.findOne({ conversationId: req.params.conversationId });

    if (!conversation) {
        return res.status(404).send("Conversation Id not found");
    }

    if (!req.file) {
        return res.status(400).send("Document missing");
    }

    return res.status(201).json({
        url: `/uploads/documents/${req.file.filename}`,
        filename: req.file.filename,
        originalName: req.file.originalname
    });
});

router.patch("/:conversationId/read", async (req, res) => {
    if (!req.body.reader){
        return res.status(404).send("Reader not found")
    }

    const reader = req.body.reader
    const convo = await Conversation.findOne({ conversationId: req.params.conversationId })

    if (!convo){
        return res.status(404).json("Conversation id not found")
    }

    if (reader != convo.userOne && reader != convo.userTwo){
        return res.status(404).send("Reader not found within given conversation id")
    }

    for (const message of convo.messages){
        if (reader == convo.userOne){
            message.userOneRead = true
        }
        else{
            message.userTwoRead = true
        }
    }

    await convo.save()
    return res.send("Successfully processed read")
});

export default router;
