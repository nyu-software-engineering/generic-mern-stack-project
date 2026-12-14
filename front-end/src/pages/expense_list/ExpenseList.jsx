import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import SplitLeaseLogo from "../../assets/splitlease-blank-background-logo.png"
import { getCurrentUser } from "../login/authApi"
import {
  createHouseholdExpense,
  getHouseholdExpenses,
  settleExpense,
} from "./expenseApi"
import "./ExpenseList.css"

const EMPTY_FORM = {
  name: "",
  description: "",
  amount: "",
  expenseType: "one-time",
  recipientMode: "all",
  recipientMemberIds: [],
};
import Header from '../../components/Header';

const ExpenseList = () => {
  const navigate = useNavigate()
  const currentUser = getCurrentUser()
  const householdId = currentUser?.householdId

  const [expenses, setExpenses] = useState([])
  const [members, setMembers] = useState([])
  const [selectedExpenseId, setSelectedExpenseId] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [pageError, setPageError] = useState("")
  const [settlementError, setSettlementError] = useState("")
  const [loading, setLoading] = useState(Boolean(householdId))
  const [creating, setCreating] = useState(false)
  const [settlingExpenseId, setSettlingExpenseId] = useState(null)
  const [memberSearch, setMemberSearch] = useState("")

  const selectedExpense = expenses.find(
    (expense) => expense.id === selectedExpenseId,
  )

  const filteredMembers = members.filter((member) => {
    const fullName = `${member.firstName} ${member.lastName}`.toLowerCase()

    return fullName.includes(memberSearch.trim().toLowerCase())
  })

  const expenseTypeLabel = {
    "one-time": "One-time expense",
    recurring: "Recurring",
    other: "Other",
  };

  const isLiableForExpense = (expense) => {
    if (expense.splits?.length > 0) {
      return expense.splits.some(
        (split) => Number(split.memberId) === Number(currentUser?.id),
      );
    }

    return members.some(
      (member) => Number(member.id) === Number(currentUser?.id),
    );
  };

  const selectedRecipientNames = (expense) => {
    const liableIds =
      expense.splits?.length > 0
        ? expense.splits.map((split) => Number(split.memberId))
        : members.map((member) => Number(member.id));

    return members
      .filter((member) => liableIds.includes(Number(member.id)))
      .map((member) => `${member.firstName} ${member.lastName}`);
  };

  const unpaidExpenses = expenses.filter(
    (expense) =>
      isLiableForExpense(expense) &&
      !expense.paidByMemberIds.includes(currentUser?.id),
  );

  const memberName = (memberId) => {
    const member = members.find((currentMember) => currentMember.id === memberId)

    return member
      ? `${member.firstName} ${member.lastName}`
      : `Member #${memberId}`
  }

  useEffect(() => {
    if (!householdId) {
      return
    }

    const fetchExpenses = async () => {
      try {
        const data = await getHouseholdExpenses(householdId)
        setExpenses(data.expenses)
        setMembers(data.members ?? [])
      } catch {
        setPageError("Could not load household expenses. Please try again.")
      } finally {
        setLoading(false)
      }
    }

    fetchExpenses()
  }, [householdId])

  const handleInputChange = (event) => {
    const { name, value } = event.target

    setFormData((currentForm) => ({
      ...currentForm,
      [name]: value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (
      formData.recipientMode === "specific" &&
      formData.recipientMemberIds.length === 0
    ) {
      setFormErrors({
        recipientMemberIds: "Choose at least one roommate",
      });
      return;
    }

    setCreating(true)
    setFormErrors({})
    setPageError("")

    try {
      const result = await createHouseholdExpense(
        householdId,
        formData,
      )

      if (result.errors) {
        setFormErrors(result.errors)
        return
      }

      if (result.error) {
        setPageError(result.error)
        return
      }

      const data = await getHouseholdExpenses(householdId);

      setExpenses(data.expenses);
      setMembers(data.members ?? []);
      setSelectedExpenseId(result.expense?.id ?? null);
      setFormData(EMPTY_FORM);
      setMemberSearch("");
    } catch {
      setPageError("Could not create the one-time expense. Please try again.")
    } finally {
      setCreating(false)
    }
  }

  const handleSettle = async (expenseId) => {
    setSettlingExpenseId(expenseId)
    setSettlementError("")

    try {
      const result = await settleExpense(
        householdId,
        expenseId,
      )

      if (result.error) {
        setSettlementError(result.error)
        return
      }

      setExpenses((currentExpenses) =>
        currentExpenses.map((expense) =>
          expense.id === result.expense.id ? result.expense : expense,
        ),
      )
    } catch {
      setSettlementError("Could not settle this expense. Please try again.")
    } finally {
      setSettlingExpenseId(null)
    }
  }

  const handleRecipientChange = (memberId) => {
    setFormData((currentForm) => ({
      ...currentForm,
      recipientMemberIds: currentForm.recipientMemberIds.includes(memberId)
        ? currentForm.recipientMemberIds.filter((id) => id !== memberId)
        : [...currentForm.recipientMemberIds, memberId],
    }));
  };


  return (
    <div className="mainContainer">
      <Header page_title= "Household Expenses" backTo="/household"/>
      {pageError && <p className="expense-error">{pageError}</p>}

      <div className="sectionContainer">
        <h2 className="sectionTitle">Expenses</h2>

        {loading ? (
          <p>Loading expenses...</p>
        ) : expenses.length === 0 ? (
          <p>There are currently no expenses available.</p>
        ) : (
          <div className="expenseRows">
          {expenses.map((expense) => (
            <div key={expense.id} className="expense-item">
              <button
                type="button"
                className="listRow"
                onClick={() => setSelectedExpenseId(expense.id)}
              >
                {expense.name}
              </button>
            </div>
          ))}
          </div>
        )}
      </div>

      <div className="sectionContainer">
        <h2 className="sectionTitle">Expenses to Be Settled</h2>

        {settlementError && (
          <p className="expense-error">{settlementError}</p>
        )}

        {loading ? (
          <p>Loading expenses...</p>
        ) : unpaidExpenses.length === 0 ? (
          <p>You have no expenses to settle.</p>
        ) : (
          <div className="expenseRows">
          {unpaidExpenses.map((expense) => (
            <div key={expense.id} className="listRow expenseSettleRow">
              <button
                type="button"
                className="expenseRowName"
                onClick={() => setSelectedExpenseId(expense.id)}
              >
                {expense.name}
              </button>

              <button
                type="button"
                className="primaryButton expenseSettleButton"
                disabled={settlingExpenseId === expense.id}
                onClick={() => handleSettle(expense.id)}
              >
                {settlingExpenseId === expense.id ? "Settling..." : "Settle"}
              </button>
            </div>
          ))}
          </div>
        )}
      </div>

      <div className="sectionContainer expenseDetails">
        <h2 className="sectionTitle"></h2>

        {selectedExpense ? (
          <div>
            <p>
              <strong>Name:</strong> {selectedExpense.name}
            </p>
            <p>
              <strong>Description:</strong>{" "}
              {selectedExpense.description || "No description provided."}
            </p>
            <p>
              <strong>Price:</strong> ${Number(selectedExpense.amount).toFixed(2)}
            </p>
            <p>
              <strong>Type:</strong>{" "}
              {expenseTypeLabel[selectedExpense.kind] || "One-time expense"}
            </p>

            <p>
              <strong>Shared with:</strong>{" "}
              {selectedRecipientNames(selectedExpense).join(", ")}
            </p>

            {selectedExpense.frequency && (
              <p>
                <strong>Frequency:</strong> {selectedExpense.frequency}
              </p>
            )}

            <h2 className="expenseSubheading">Members Who Have Paid</h2>

            {selectedExpense.paidByMemberIds.length === 0 ? (
              <p>No members have settled this expense yet.</p>
            ) : (
              <ul className="paidMembersList">
                {selectedExpense.paidByMemberIds.map((memberId) => (
                  <li key={memberId}>{memberName(memberId)}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p>No expense has been selected.</p>
        )}
      </div>

      <div className="sectionContainer">
        <h2 className="sectionTitle"></h2>

        <form onSubmit={handleSubmit} className="expenseForm">
          <div>
            <label htmlFor="expenseName" className="expenseLabel" >Expense Name</label>
            <input
              className="textField"
              id="expenseName"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter expense name"
            />
            {formErrors.name && (
              <p className="field-error">{formErrors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="expenseDescription" className="expenseLabel">Description</label>
            <textarea
              className="textField"
              id="expenseDescription"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="Enter expense description"
            />
          </div>

          <div>
            <label htmlFor="expenseAmount" className="expenseLabel">Price</label>
            <input
              className="textField"
              id="expenseAmount"
              type="text"
              name="amount"
              value={formData.amount}
              onChange={handleInputChange}
              placeholder="Enter expense price"
            />
            {formErrors.amount && (
              <p className="field-error">{formErrors.amount}</p>
            )}
          </div>

          <fieldset className="expenseChoiceGroup">
            <legend className="expenseLabel">Expense Type</legend>

            {[
              ["one-time", "One-time expense"],
              ["recurring", "Recurring"],
              ["other", "Other"],
            ].map(([value, label]) => (
              <label className="expenseChoice" key={value}>
                <input
                  type="radio"
                  name="expenseType"
                  value={value}
                  checked={formData.expenseType === value}
                  onChange={handleInputChange}
                />
                {label}
              </label>
            ))}
          </fieldset>

          <fieldset className="expenseChoiceGroup">
            <legend className="expenseLabel">Who needs to pay?</legend>

            <label className="expenseChoice">
              <input
                type="radio"
                name="recipientMode"
                value="all"
                checked={formData.recipientMode === "all"}
                onChange={() =>
                  setFormData((currentForm) => ({
                    ...currentForm,
                    recipientMode: "all",
                    recipientMemberIds: [],
                  }))
                }
              />
              All roommates
            </label>

            <label className="expenseChoice">
              <input
                type="radio"
                name="recipientMode"
                value="specific"
                checked={formData.recipientMode === "specific"}
                onChange={() =>
                  setFormData((currentForm) => ({
                    ...currentForm,
                    recipientMode: "specific",
                  }))
                }
              />
              Specific roommates
            </label>

            {formData.recipientMode === "specific" && (
              <div className="recipientSelector">
                <label className="expenseLabel" htmlFor="memberSearch">
                  Search roommates
                </label>

                <input
                  className="textField recipientSearch"
                  id="memberSearch"
                  type="search"
                  value={memberSearch}
                  onChange={(event) => setMemberSearch(event.target.value)}
                  placeholder="Search by name"
                />

                {filteredMembers.length === 0 ? (
                  <p className="recipientSearchEmpty" role="status">
                    No roommates match your search.
                  </p>
                ) : (
                  <div className="recipientCheckboxes">
                    {filteredMembers.map((member) => (
                      <label className="recipientCheckbox" key={member.id}>
                        <input
                          type="checkbox"
                          checked={formData.recipientMemberIds.includes(member.id)}
                          onChange={() => handleRecipientChange(member.id)}
                        />
                        {member.firstName} {member.lastName}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            {formErrors.recipientMemberIds && (
              <p className="field-error">{formErrors.recipientMemberIds}</p>
            )}
          </fieldset>

          <button type="submit" className="primaryButton" disabled={creating}>
            {creating ? "Submitting..." : "Submit Expense"}
          </button>
        </form>
      </div>

      <div className="sectionContainer expenseActions">
        <button
          className="primaryButton"
          type="button"
          onClick={() => navigate("/rent-split")}
        >
          Split Rent
        </button>
        <button
          className="primaryButton"
          type="button"
          onClick={() => navigate("/monthly-activity")}
        >
          See Monthly Activity
        </button>
      </div>
    </div>
  )
}

export default ExpenseList