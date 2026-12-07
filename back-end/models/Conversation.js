import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema({
    conversationId: Number,
    userOne: String,
    userTwo: String,
    messages: [
        {
            sender: String,
            date: Date,
            content: String,
            userOneRead: Boolean,
            userTwoRead: Boolean,
        },
    ],
});

export default mongoose.model("Conversation", conversationSchema);
