const sinon = require("sinon");
const chai = require("chai");
const chaiHttp = require("chai-http");
const { signToken } = require("../utils/token")

const recurringBills = require("../services/recurringBillService");
const app = require("../app");

chai.use(chaiHttp);
const { expect } = chai;

const bill = {
  id: "507f1f77bcf86cd799439011",
  householdId: 1,
  name: "Rent",
  description: "Apartment rent",
  amount: 1200,
  recipientMode: "all",
  frequency: "monthly",
  active: true,
  lastChargedPeriod: "2026-12",
};

const authHeader = () => ({
  Authorization: `Bearer ${signToken({
    id: 1,
    firstName: "Ava",
    lastName: "Payer",
    email: "ava@example.com",
    householdIds: [1],
  })}`,
});

describe("Recurring bill routes", () => {
  const originalListBills = recurringBills.listRecurringBills;
  const originalCreateBill = recurringBills.createRecurringBill;

  afterEach(() => {
    recurringBills.listRecurringBills = originalListBills;
    recurringBills.createRecurringBill = originalCreateBill;
  });

  it("lists recurring bills", async () => {
    recurringBills.listRecurringBills = async () => ({ bills: [bill] });

    const response = await chai
      .request(app)
      .get("/api/households/1/recurring-bills");

    expect(response).to.have.status(200);
    expect(response.body.bills).to.deep.equal([bill]);
  });

  it("validates and creates a recurring bill", async () => {
    const createBill = sinon.stub().resolves({ bill });
    recurringBills.createRecurringBill = createBill;

    const response = await chai
      .request(app)
      .post("/api/households/1/recurring-bills")
      .set(authHeader())
      .send({
        name: "Rent",
        description: "Apartment rent",
        amount: "1200.00",
        recipientMode: "all",
        frequency: "monthly",
      });

    expect(response).to.have.status(201);
    expect(response.body.bill).to.deep.equal(bill);
    expect(createBill.calledWith(1, {
      name: "Rent",
      description: "Apartment rent",
      amount: 1200,
      recipientMode: "all",
      frequency: "monthly",
    })).to.equal(true);
  });

  it("rejects a non-positive amount before calling the service", async () => {
    const createBill = sinon.stub();
    recurringBills.createRecurringBill = createBill;

    const response = await chai
      .request(app)
      .post("/api/households/1/recurring-bills")
      .set(authHeader())
      .send({
        name: "Rent",
        amount: "0",
        recipientMode: "all",
        frequency: "monthly",
      });

    expect(response).to.have.status(400);
    expect(response.body.errors).to.deep.equal({
      amount: "Amount must be greater than zero",
    });
    expect(createBill.called).to.equal(false);
  });

  it("rejects a non-monthly frequency before calling the service", async () => {
    const createBill = sinon.stub();
    recurringBills.createRecurringBill = createBill;

    const response = await chai
      .request(app)
      .post("/api/households/1/recurring-bills")
      .set(authHeader())
      .send({
        name: "Rent",
        amount: "1200.00",
        recipientMode: "all",
        frequency: "weekly",
      });

    expect(response).to.have.status(400);
    expect(response.body.errors).to.deep.equal({
      frequency: "Frequency must be monthly",
    });
    expect(createBill.called).to.equal(false);
  });
});