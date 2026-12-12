const express = require("express");
const { body, query, param, validationResult } = require("express-validator");
const Protocol = require("../models/Protocol");
const User = require("../models/User");
const localMembers = require("../mock-data/members.json");

const router = express.Router();

const calcStatus = (approvals, memberCount) => {
      return approvals >= memberCount ? "approved" : "pending";
};

 const getMemberCountForHousehold = async (householdId) => {
    const dbCount = await User.countDocuments({ householdIds: householdId });
    if (dbCount > 0) {
        return dbCount;
    }
    return localMembers.filter(
        (m) => Array.isArray(m.household_ids) && m.household_ids.includes(householdId)
      ).length;
};

const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return res.status(400).json({
            error: errors.array()[0].msg,
            errors: errors.array(),
        });
    }
    return next();
};

const validateListProtocols = [
    query("household_id")
        .optional()
        .isInt({ min: 1 })
        .withMessage("Household ID must be a positive integer")
        .toInt(),
    handleValidationErrors,
];

const validateProtocolProposal = [
    body("household_id")
        .isInt({ min: 1 })
        .withMessage("Household ID must be a positive integer")
        .toInt(),
    body("protocol_name")
        .trim()
        .notEmpty()
        .withMessage("Protocol name is required")
        .isLength({ max: 100 })
        .withMessage("Protocol name must be 100 characters or less"),
    body("protocol_description")
        .trim()
        .notEmpty()
        .withMessage("Protocol description is required")
        .isLength({ max: 1000 })
        .withMessage("Protocol description must be 1000 characters or less"),
    body("proposed_by")
        .trim()
        .notEmpty()
        .withMessage("Proposer is required"),  
     body("proposed_by_id")
      .trim()
      .notEmpty()
      .withMessage("Proposer ID is required"),
    handleValidationErrors,
];

const validateProtocolId = [
    param("id").isMongoId().withMessage("Invalid protocol ID"),
      handleValidationErrors,
];
const validateApproval = [
    param("id").isMongoId().withMessage("Invalid protocol ID"),
    body("approved_by")
        .trim()
        .notEmpty()
        .withMessage("Approver is required"),
    handleValidationErrors,
];

// GET /protocols , view all protocols
router.get("/", validateListProtocols,async (req, res) => {
    try {
        const filter =
            req.query.household_id !== undefined
            ? { household_id: Number(req.query.household_id) }
            : {};
        const protocols = await Protocol.find(filter).sort({ createdAt: -1 });
        return res.status(200).json(protocols);
    } catch (err) {
        console.error("Error fetching protocols:", err);
        return res.status(500).json({ error: "Failed to fetch protocols." });
    }
});

// GET, view single protocol
router.get("/:id", validateProtocolId, async (req, res) => {
    try {
        const protocol = await Protocol.findById(req.params.id);
        if (!protocol) {
          return res.status(404).json({ error: "Protocol not found." });
        }
        return res.status(200).json(protocol);
    } catch (err) {
        console.error("Error fetching protocol:", err);
        return res.status(500).json({ error: "Failed to fetch protocol." });
    }
});


// POST, proposes a new protocol with validation
router.post("/", validateProtocolProposal, async (req, res) => {
    try {
        const {
          household_id,
          protocol_name,
          protocol_description,
          proposed_by,
          proposed_by_id,
        } = req.body;
    
        const memberCount = await getMemberCountForHousehold(household_id);
        if (memberCount === 0) {
          return res.status(404).json({ error: "Household not found." });
        }

        const approvedBy = [proposed_by_id];
        const approvals = approvedBy.length;
    
        const newProtocol = await Protocol.create({
          household_id,
          protocol_name,
          protocol_description,
          proposed_by,
          proposed_by_id,
          approved_by: approvedBy,
          approvals,
          member_count: memberCount,
          status: calcStatus(approvals, memberCount),
        });
    
        return res.status(201).json(newProtocol);
      } catch (err) {
        console.error("Error creating protocol:", err);
        return res.status(500).json({ error: "Failed to create protocol." });
      }
});


// POST, approves a new protocol
router.post("/:id/approve", validateApproval, async (req, res) => {
    try {
        if (
            protocol.proposed_by_id === approved_by ||
            protocol.approved_by.includes(approved_by)
            ) {
            return res
                .status(400)
                .json({ error: "You have already approved this protocol." });
        }
        const { approved_by } = req.body;
        const protocol = await Protocol.findById(req.params.id);
    
        if (!protocol) {
          return res.status(404).json({ error: "Protocol not found." });
        }
    
        if (
          protocol.status === "approved" ||
          protocol.approvals >= protocol.member_count
        ) {
          return res
            .status(400)
            .json({ error: "Protocol is already fully approved." });
        }
    
        if (protocol.approved_by.includes(approved_by)) {
          return res
            .status(400)
            .json({ error: "You have already approved this protocol." });
        }
    
        protocol.approved_by.push(approved_by);
        protocol.approvals = protocol.approved_by.length;
        protocol.status = calcStatus(protocol.approvals, protocol.member_count);
    
        await protocol.save();
    
        return res.status(200).json(protocol);
    } catch (err) {
        console.error("Error approving protocol:", err);
        return res.status(500).json({ error: "Failed to approve protocol." });
      }
});

const validateDisapprove = [
    param("id").isMongoId().withMessage("Invalid protocol ID"),
    body("user_id")
    .trim()
    .notEmpty()
    .withMessage("User ID is required"),
    handleValidationErrors,
];

router.delete("/:id", validateDisapprove, async (req, res) => {
    try {
        const { user_id } = req.body;
        const protocol = await Protocol.findById(req.params.id);

        if (!protocol) {
            return res.status(404).json({ error: "Protocol not found." });
        }

        const proposerId = protocol.proposed_by_id || protocol.approved_by?.[0];
        if (proposerId !== user_id) {
            return res.status(403).json({
            error: "Only the proposer can disapprove and delete this protocol.",
            });
        }

        await Protocol.findByIdAndDelete(req.params.id);

        return res.status(200).json({ deletedId: req.params.id });

        } catch (err) {
            console.error("Error deleting protocol:", err);
            return res.status(500).json({ error: "Failed to delete protocol." });
        }
});




module.exports = router;