const mongoose = require("mongoose");
    const protocolSchema = new mongoose.Schema(
    {
        household_id: {
          type: Number,
          required: true,
          index: true,
        },
        protocol_name: {
          type: String,
          required: true,
          trim: true,
          maxlength: 100,
        },
        protocol_description: {
          type: String,
          required: true,
          trim: true,
          maxlength: 1000,
        },
        proposed_by: {
          type: String,
          required: true,
          trim: true,
        },
        approved_by: {
          type: [String],
          required: true,
        },
        approvals: {
          type: Number,
          required: true,
          min: 1,
        },
        member_count: {
          type: Number,
          required: true,
          min: 1,
        },
        status: {
          type: String,
          enum: ["pending", "approved"],
          required: true,
        },
        proposed_by_id: {
          type: String,
          trim: true,
        },
    },
    {
        timestamps: true,
        toJSON: {
          virtuals: true,
          versionKey: false,
          transform: (_doc, ret) => {
            delete ret._id;
            },
        },
    }
);

module.exports = mongoose.models.Protocol || mongoose.model("Protocol", protocolSchema);
