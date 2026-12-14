import { useEffect, useState } from "react";
import Header from "../../components/Header";
import { getCurrentUser } from "../login/authApi";
import { getDebts, settlePayment } from "./settleApi";
import "./SettlePayments.css";

const formatMoney = (amount) => `$${Math.abs(amount).toFixed(2)}`;

const SettlePayments = () => {
  const currentUser = getCurrentUser();
  const householdId = currentUser?.householdId;

  const [debts, setDebts] = useState([]);
  const [toMemberId, setToMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!householdId) {
      return;
    }

    const loadDebts = async () => {
      try {
        const data = await getDebts(householdId);
        setDebts(data.debts);
      } catch {
        setMessage({
          type: "error",
          text: "Could not load settlement information.",
        });
      }
    };

    loadDebts();
  }, [householdId]);

  const currentMemberId = Number(currentUser?.id);

  const outgoingDebts = debts.filter(
    (debt) => debt.fromMemberId === currentMemberId,
  );

  const incomingDebts = debts.filter(
    (debt) => debt.toMemberId === currentMemberId,
  );

  const outgoingTotal = outgoingDebts.reduce(
    (total, debt) => total + debt.amount,
    0,
  );

  const incomingTotal = incomingDebts.reduce(
    (total, debt) => total + debt.amount,
    0,
  );

  const selectedDebt = outgoingDebts.find(
    (debt) => debt.toMemberId === Number(toMemberId),
  );

  const refreshDebts = async () => {
    const data = await getDebts(householdId);
    setDebts(data.debts);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage(null);

    try {
      const result = await settlePayment(householdId, {
        fromMemberId: currentMemberId,
        toMemberId: Number(toMemberId),
        amount: Number(amount),
      });

      if (result.error) {
        setMessage({ type: "error", text: result.error });

        try {
          await refreshDebts();
        } catch {
          // Keep the payment error visible if refreshed data is unavailable.
        }

        return;
      }

      setMessage({ type: "success", text: result.message });
      setAmount("");
      setToMemberId("");
      await refreshDebts();
    } catch {
      setMessage({
        type: "error",
        text: "Could not reach the server. Please try again.",
      });
    }
  };

  if (!householdId) {
    return (
      <div className="mainContainer">
        <Header page_title="Settle Payments" backTo="/home" />
        <p className="settleMessage">
          Log in and choose a household on the Home page first.
        </p>
      </div>
    );
  }

  return (
    <div className="mainContainer">
      <Header page_title="Settle Payments" backTo="/household" />

      <div className="sectionContainer">
        <h2 className="sectionTitle">My Settlement</h2>

        {outgoingDebts.length === 0 && incomingDebts.length === 0 ? (
          <p className="settleMessage">You&apos;re all settled up.</p>
        ) : (
          <>
            {outgoingDebts.length > 0 && (
              <div className="settlementGroup">
                <h3 className="settlementHeading">
                  You owe {formatMoney(outgoingTotal)}
                </h3>

                <div className="settleList">
                  {outgoingDebts.map((debt) => (
                    <div
                      key={`${debt.fromMemberId}-${debt.toMemberId}`}
                      className="listRow settleRow"
                    >
                      <span>{debt.toName}</span>
                      <span className="settleOwes">
                        {formatMoney(debt.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {incomingDebts.length > 0 && (
              <div className="settlementGroup">
                <h3 className="settlementHeading">
                  You&apos;re owed {formatMoney(incomingTotal)}
                </h3>

                <div className="settleList">
                  {incomingDebts.map((debt) => (
                    <div
                      key={`${debt.fromMemberId}-${debt.toMemberId}`}
                      className="listRow settleRow"
                    >
                      <span>{debt.fromName}</span>
                      <span className="settleOwed">
                        {formatMoney(debt.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <form className="sectionContainer" onSubmit={handleSubmit}>
        <h2 className="sectionTitle">Pay a Roommate</h2>

        <label htmlFor="settleTo" className="settleLabel">
          Pay to
        </label>

        <select
          id="settleTo"
          className="textField"
          value={toMemberId}
          onChange={(event) => setToMemberId(event.target.value)}
          disabled={outgoingDebts.length === 0}
          required
        >
          <option value="">Choose who to pay</option>

          {outgoingDebts.map((debt) => (
            <option key={debt.toMemberId} value={debt.toMemberId}>
              {debt.toName} — {formatMoney(debt.amount)}
            </option>
          ))}
        </select>

        <label htmlFor="settleAmount" className="settleLabel">
          Amount
        </label>

        <input
          id="settleAmount"
          type="number"
          min="0.01"
          max={selectedDebt?.amount}
          step="0.01"
          className="textField"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          disabled={outgoingDebts.length === 0}
          required
        />

        {message && (
          <p
            className={
              message.type === "error" ? "settleError" : "settleSuccess"
            }
          >
            {message.text}
          </p>
        )}

        <button
          type="submit"
          className="primaryButton settleButton"
          disabled={outgoingDebts.length === 0}
        >
          Settle
        </button>
      </form>
    </div>
  );
};

export default SettlePayments;