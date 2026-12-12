const chai = require("chai");
const chaiHttp = require("chai-http");
const app = require("../app");
const sinon = require("sinon");
const Protocol = require("../models/Protocol");
const User = require("../models/User");

const { expect } = chai;
chai.use(chaiHttp);

const VALID_ID = "507f1f77bcf86cd799439011";
const MISSING_ID = "507f1f77bcf86cd799439099";

const makeProtocol = (overrides = {}) => ({
  id: VALID_ID,
  household_id: 1,
  protocol_name: "Quiet hours after 11pm",
  protocol_description: "Keep noise levels down between 11pm and 7am Sunday through Thursday.",
  proposed_by: "John Doe",
  approved_by: ["John Doe", "Jane Doe", "Alex Smith"],
  approvals: 3,
  member_count: 4,
  status: "pending",
  save: sinon.stub().resolves(),
  ...overrides,
});

describe("Protocols API (/api/protocols)", () => {
  afterEach(() => {
    sinon.restore();
  });
    
  describe("GET /api/protocols", () => {
    it("returns all protocols when no household_id query is provided", async () => {
      const mockProtocols = [
        makeProtocol(),
        makeProtocol({
          id: "507f1f77bcf86cd799439012",
          protocol_name: "Dishes washed within 24 hours",
          approvals: 4,
          status: "approved",
        }),
      ];
    
      const sortStub = sinon.stub().resolves(mockProtocols);
      const findStub = sinon.stub(Protocol, "find").returns({ sort: sortStub });
    
      const res = await chai.request(app).get("/api/protocols");
    
      expect(res).to.have.status(200);
      expect(res.body).to.be.an("array").with.lengthOf(2);
      expect(res.body[0]).to.include({
        id: VALID_ID,
        protocol_name: "Quiet hours after 11pm",
        status: "pending",
      });
      expect(findStub.calledOnceWithExactly({})).to.equal(true);
      expect(sortStub.calledOnceWithExactly({ createdAt: -1 })).to.equal(true);
    });
    
    it("filters protocols by household_id when provided", async () => {
      const mockProtocols = [makeProtocol({ household_id: 2 })];
      const sortStub = sinon.stub().resolves(mockProtocols);
      const findStub = sinon.stub(Protocol, "find").returns({ sort: sortStub });
    
      const res = await chai.request(app).get("/api/protocols?household_id=2");
    
      expect(res).to.have.status(200);
      expect(res.body).to.have.lengthOf(1);
      expect(findStub.calledOnceWithExactly({ household_id: 2 })).to.equal(true);
    });
    
    it("returns 400 when household_id query param is not a positive integer", async () => {
      const findStub = sinon.stub(Protocol, "find");
    
      const res = await chai.request(app).get("/api/protocols?household_id=abc");
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property(
        "error",
        "Household ID must be a positive integer"
      );
      expect(findStub.called).to.equal(false);
    });
    
    it("returns 500 when fetching protocols fails", async () => {
      const sortStub = sinon.stub().rejects(new Error("DB error"));
      sinon.stub(Protocol, "find").returns({ sort: sortStub });
    
      const res = await chai.request(app).get("/api/protocols");
    
      expect(res).to.have.status(500);
      expect(res.body).to.have.property("error", "Failed to fetch protocols.");
    });
  });
    
  describe("GET /api/protocols/:id", () => {
    it("returns a single protocol", async () => {
      const mockProtocol = makeProtocol();
      const findByIdStub = sinon
        .stub(Protocol, "findById")
        .resolves(mockProtocol);
    
      const res = await chai.request(app).get(`/api/protocols/${VALID_ID}`);
    
      expect(res).to.have.status(200);
      expect(res.body).to.include({
        id: VALID_ID,
        protocol_name: "Quiet hours after 11pm",
      });
      expect(findByIdStub.calledOnceWithExactly(VALID_ID)).to.equal(true);
    });
    
    it("returns 400 for an invalid MongoDB ID", async () => {
      const findByIdStub = sinon.stub(Protocol, "findById");
    
      const res = await chai.request(app).get("/api/protocols/not-an-id");
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Invalid protocol ID");
      expect(findByIdStub.called).to.equal(false);
    });
    
    it("returns 404 for a nonexistent protocol", async () => {
      sinon.stub(Protocol, "findById").resolves(null);
    
      const res = await chai.request(app).get(`/api/protocols/${MISSING_ID}`);
    
      expect(res).to.have.status(404);
      expect(res.body).to.have.property("error", "Protocol not found.");
    });
  });
    
  describe("POST /api/protocols", () => {
    it("returns 400 when household_id is invalid", async () => {
      const createStub = sinon.stub(Protocol, "create");
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: "abc",
        protocol_name: "Clean Kitchen",
        protocol_description: "Clean up after yourself.",
        proposed_by: "Demo User",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property(
        "error",
        "Household ID must be a positive integer"
      );
      expect(createStub.called).to.equal(false);
    });
    
    it("returns 400 when protocol_name is missing", async () => {
      const createStub = sinon.stub(Protocol, "create");
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 1,
        protocol_name: "   ",
        protocol_description: "Clean up after yourself.",
        proposed_by: "Demo User",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Protocol name is required");
      expect(createStub.called).to.equal(false);
    });
    
    it("returns 400 when protocol_description is missing", async () => {
      const createStub = sinon.stub(Protocol, "create");
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 1,
        protocol_name: "Clean Kitchen",
        protocol_description: "",
        proposed_by: "Demo User",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property(
        "error",
        "Protocol description is required"
      );
      expect(createStub.called).to.equal(false);
    });
    
    it("returns 400 when proposed_by is missing", async () => {
      const createStub = sinon.stub(Protocol, "create");
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 1,
        protocol_name: "Clean Kitchen",
        protocol_description: "Wipe counters after cooking.",
        proposed_by: "  ",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Proposer is required");
      expect(createStub.called).to.equal(false);
    });

    it("returns 400 when proposed_by_id is missing", async () => {
      const createStub = sinon.stub(Protocol, "create");

      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 1,
        protocol_name: "Clean Kitchen",
        protocol_description: "Wipe counters after cooking.",
        proposed_by: "Demo User",
        proposed_by_id: "  ",
      });

      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Proposer ID is required");
      expect(createStub.called).to.equal(false);
    });
    
    it("returns 404 when the household has no members", async () => {
      sinon.stub(User, "countDocuments").resolves(0);
      const createStub = sinon.stub(Protocol, "create");
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 999,
        protocol_name: "Clean Kitchen",
        protocol_description: "Wipe counters after cooking.",
        proposed_by: "Demo User",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(404);
      expect(res.body).to.have.property("error", "Household not found.");
      expect(createStub.called).to.equal(false);
    });
    
    it("creates a new pending protocol using member_count from User collection", async () => {
      const countStub = sinon.stub(User, "countDocuments").resolves(4);
      const savedProtocol = makeProtocol({
        household_id: 1,
        protocol_name: "Take out trash",
        protocol_description: "Every Monday night",
        proposed_by: "Demo User",
        approved_by: ["1"],
        approvals: 1,
        member_count: 4,
        status: "pending",
      });
      const createStub = sinon.stub(Protocol, "create").resolves(savedProtocol);
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 1,
        protocol_name: "  Take out trash  ",
        protocol_description: "  Every Monday night  ",
        proposed_by: "  Demo User  ",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(201);
      expect(countStub.calledOnceWithExactly({ householdIds: 1 })).to.equal(true);
      expect(
        createStub.calledOnceWithExactly({
          household_id: 1,
          protocol_name: "Take out trash",
          protocol_description: "Every Monday night",
          proposed_by: "Demo User",
          approved_by: ["1"],
          approvals: 1,
          member_count: 4,
          status: "pending",
          proposed_by_id: "1",
        })
      ).to.equal(true);
      expect(res.body).to.include({
        household_id: 1,
        protocol_name: "Take out trash",
        protocol_description: "Every Monday night",
        proposed_by: "Demo User",
        approvals: 1,
        member_count: 4,
        status: "pending",
      });
    });
    
    it("falls back to mock members count when User collection returns 0", async () => {
      sinon.stub(User, "countDocuments").resolves(0);
      const savedProtocol = makeProtocol({
        household_id: 1,
        protocol_name: "No loud music",
        protocol_description: "Keep volume low after 10pm",
        proposed_by: "Demo User",
        approved_by: ["1"],
        approvals: 1,
        member_count: 5,
        status: "pending",
      });
      const createStub = sinon.stub(Protocol, "create").resolves(savedProtocol);
    
      const res = await chai.request(app).post("/api/protocols").send({
        household_id: 1,
        protocol_name: "No loud music",
        protocol_description: "Keep volume low after 10pm",
        proposed_by: "Demo User",
        proposed_by_id: "1",
      });
    
      expect(res).to.have.status(201);
      expect(
        createStub.calledOnceWithMatch({
          household_id: 1,
          member_count: 5,
          status: "pending",
        })
      ).to.equal(true);
    });
  });
    
  describe("POST /api/protocols/:id/approve", () => {
    it("returns 400 for an invalid MongoDB ID", async () => {
      const findByIdStub = sinon.stub(Protocol, "findById");
    
      const res = await chai
        .request(app)
        .post("/api/protocols/not-an-id/approve")
        .send({ approved_by: "Jane Doe" });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Invalid protocol ID");
      expect(findByIdStub.called).to.equal(false);
    });
    
    it("returns 400 when approved_by is missing", async () => {
      const findByIdStub = sinon.stub(Protocol, "findById");
    
      const res = await chai
        .request(app)
        .post(`/api/protocols/${VALID_ID}/approve`)
        .send({ approved_by: "   " });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Approver is required");
      expect(findByIdStub.called).to.equal(false);
    });
    
    it("returns 404 for a nonexistent protocol", async () => {
      sinon.stub(Protocol, "findById").resolves(null);
    
      const res = await chai
        .request(app)
        .post(`/api/protocols/${MISSING_ID}/approve`)
        .send({ approved_by: "Jane Doe" });
    
      expect(res).to.have.status(404);
      expect(res.body).to.have.property("error", "Protocol not found.");
    });
    
    it("returns 400 if the protocol is already fully approved", async () => {
      const mockProtocol = makeProtocol({
        approved_by: ["A", "B", "C", "D"],
        approvals: 4,
        member_count: 4,
        status: "approved",
      });
      sinon.stub(Protocol, "findById").resolves(mockProtocol);
    
      const res = await chai
        .request(app)
        .post(`/api/protocols/${VALID_ID}/approve`)
        .send({ approved_by: "E" });
    
      expect(res).to.have.status(400);
      expect(res.body).to.have.property(
        "error",
        "Protocol is already fully approved."
      );
      expect(mockProtocol.save.called).to.equal(false);
    });
    
    it("returns 400 if the user has already approved the protocol", async () => {
      const mockProtocol = makeProtocol({
        approved_by: ["John Doe"],
        approvals: 1,
        member_count: 4,
        status: "pending",
      });
      sinon.stub(Protocol, "findById").resolves(mockProtocol);

      const res = await chai
        .request(app)
        .post(`/api/protocols/${VALID_ID}/approve`)
        .send({ approved_by: "John Doe" });

      expect(res).to.have.status(400);
      expect(res.body).to.have.property(
        "error",
        "You have already approved this protocol."
      );
      expect(mockProtocol.save.called).to.equal(false);
    });

    it("stores the approver, increments approvals, updates status to approved, and saves", async () => {
      const mockProtocol = makeProtocol({
        approved_by: ["John Doe", "Jane Doe", "Alex Smith"],
        approvals: 3,
        member_count: 4,
        status: "pending",
      });
      sinon.stub(Protocol, "findById").resolves(mockProtocol);

      const res = await chai
        .request(app)
        .post(`/api/protocols/${VALID_ID}/approve`)
        .send({ approved_by: "Demo User" });

      expect(res).to.have.status(200);
      expect(mockProtocol.save.calledOnce).to.equal(true);
      expect(res.body).to.include({
        id: VALID_ID,
        approvals: 4,
        member_count: 4,
        status: "approved",
      });
      expect(res.body.approved_by).to.deep.equal([
        "John Doe",
        "Jane Doe",
        "Alex Smith",
        "Demo User",
      ]);
    });
  });

  describe("DELETE /api/protocols/:id", () => {
    it("returns 400 for an invalid MongoDB ID", async () => {
      const findByIdStub = sinon.stub(Protocol, "findById");

      const res = await chai
        .request(app)
        .delete("/api/protocols/not-an-id")
        .send({ user_id: "1" });

      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "Invalid protocol ID");
      expect(findByIdStub.called).to.equal(false);
    });

    it("returns 400 when user_id is missing", async () => {
      const findByIdStub = sinon.stub(Protocol, "findById");

      const res = await chai
        .request(app)
        .delete(`/api/protocols/${VALID_ID}`)

      expect(res).to.have.status(400);
      expect(res.body).to.have.property("error", "User ID is required");
      expect(findByIdStub.called).to.equal(false);
    });

    it("returns 404 for a nonexistent protocol", async () => {
      sinon.stub(Protocol, "findById").resolves(null);

      const res = await chai
        .request(app)
        .delete(`/api/protocols/${MISSING_ID}`)
        .send({ user_id: "1" });

      expect(res).to.have.status(404);
      expect(res.body).to.have.property("error", "Protocol not found.");
    });

    it("returns 403 when a non-proposer tries to disapprove and delete", async () => {
      const mockProtocol = makeProtocol({
        proposed_by_id: "1",
        approved_by: ["1", "2"],
      });
      sinon.stub(Protocol, "findById").resolves(mockProtocol);
      const deleteStub = sinon.stub(Protocol, "findByIdAndDelete");

      const res = await chai
        .request(app)
        .delete(`/api/protocols/${VALID_ID}`)
        .send({ user_id: "2" });

      expect(res).to.have.status(403);
      expect(res.body).to.have.property(
        "error",
        "Only the proposer can disapprove and delete this protocol."
      );
      expect(deleteStub.called).to.equal(false);
    });

    it("deletes the protocol when the proposer disapproves", async () => {
      const mockProtocol = makeProtocol({
        proposed_by_id: "1",
        approved_by: ["1", "2"],
      });
      sinon.stub(Protocol, "findById").resolves(mockProtocol);
      const deleteStub = sinon
        .stub(Protocol, "findByIdAndDelete")
        .resolves(mockProtocol);

      const res = await chai
        .request(app)
        .delete(`/api/protocols/${VALID_ID}`)
        .send({ user_id: "1" });

      expect(res).to.have.status(200);
      expect(deleteStub.calledOnceWithExactly(VALID_ID)).to.equal(true);
      expect(res.body).to.deep.equal({ deletedId: VALID_ID });
    });
  });
});
