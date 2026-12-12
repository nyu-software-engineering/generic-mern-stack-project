const { expect } = require("chai")
const { savePayment, listPayments } = require("../services/paymentService")

// fake Payment model backed by a plain array, so the tests never touch the real database
const makePaymentModel = (rows = []) => ({
  rows,
  create: async (doc) => {
    const saved = { _id: `id${rows.length + 1}`, settledAt: new Date("2026-12-06T12:00:00Z"), ...doc }
    rows.push(saved)
    return saved
  },
  find: (query) => ({
    sort: () => ({
      lean: async () =>
        rows.filter((row) => query.householdId === undefined || row.householdId === query.householdId),
    }),
  }),
})

describe("paymentService.savePayment", () => {
  it("saves the payment to the database", async () => {
    const PaymentModel = makePaymentModel()

    await savePayment(1, { fromMemberId: 3, toMemberId: 1, amount: 50 }, PaymentModel)

    expect(PaymentModel.rows).to.have.lengthOf(1)
    expect(PaymentModel.rows[0]).to.include({ householdId: 1, fromMemberId: 3, toMemberId: 1, amount: 50 })
  })

  it("returns the saved payment with its id and settle time", async () => {
    const PaymentModel = makePaymentModel()

    const payment = await savePayment(1, { fromMemberId: 3, toMemberId: 1, amount: 50 }, PaymentModel)

    expect(payment).to.deep.equal({
      id: "id1",
      householdId: 1,
      fromMemberId: 3,
      toMemberId: 1,
      amount: 50,
      settledAt: "2026-12-06T12:00:00.000Z",
    })
  })

  it("stores ids as numbers and rounds the amount to cents", async () => {
    const PaymentModel = makePaymentModel()

    await savePayment("2", { fromMemberId: "4", toMemberId: "7", amount: "10.456" }, PaymentModel)

    expect(PaymentModel.rows[0]).to.include({ householdId: 2, fromMemberId: 4, toMemberId: 7, amount: 10.46 })
  })

  it("passes database errors up to the route", async () => {
    const PaymentModel = makePaymentModel()
    PaymentModel.create = async () => {
      throw new Error("Atlas is down")
    }

    let message = null
    try {
      await savePayment(1, { fromMemberId: 3, toMemberId: 1, amount: 5 }, PaymentModel)
    } catch (error) {
      message = error.message
    }

    expect(message).to.equal("Atlas is down")
  })
})

describe("paymentService.listPayments", () => {
  const rows = [
    { _id: "a", householdId: 1, fromMemberId: 3, toMemberId: 1, amount: 20, settledAt: new Date("2026-12-01") },
    { _id: "b", householdId: 2, fromMemberId: 9, toMemberId: 4, amount: 5, settledAt: new Date("2026-12-02") },
  ]

  it("returns only the payments for one household", async () => {
    const payments = await listPayments(1, makePaymentModel([...rows]))

    expect(payments).to.have.lengthOf(1)
    expect(payments[0]).to.include({ id: "a", householdId: 1, amount: 20 })
  })

  it("returns every payment when no household is given", async () => {
    const payments = await listPayments(undefined, makePaymentModel([...rows]))

    expect(payments.map((p) => p.id)).to.deep.equal(["a", "b"])
  })
})
