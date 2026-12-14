const path = require("path");
require("dotenv").config();

const express = require("express");
const households = require("./mock-data/households.json");
const expenses = require("./mock-data/expenses.json");

const { getHouseholdActivity } = require("./services/activityService");
const protocolsRouter = require("./services/protocols")
const { router: purchaseAssetRouter } = require("./services/purchase_asset");
const editAssetRouter = require("./services/edit_asset");
const authService = require("./services/authService");
const { registerValidators, loginValidators } = require("./validators/authValidators");
const passwordResetService = require("./services/passwordResetService");
const profileService = require("./services/profileService");
const { updateProfileValidators } = require("./validators/profileValidators");
const {
  forgotPasswordValidators,
  resetPasswordValidators,
} = require("./validators/passwordResetValidators");
const { signToken } = require("./utils/token");
const requireAuth = require("./middleware/requireAuth");
const householdService = require("./services/householdService");
const User = require("./models/User");
const roommateService = require("./services/roommateService");
const recurringBillService = require("./services/recurringBillService");
const expenseService = require("./services/expenseService");
const rentSplitService = require("./services/rentSplitService");
const paymentService = require("./services/paymentService");
const overallBalanceService = require("./services/overallBalanceService");
const { settlePaymentValidators } = require("./validators/paymentValidators");
const { removeRoommateValidators } = require("./validators/roommateValidators");
const { createHouseholdValidators, 
        joinHouseholdValidators } = require("./validators/householdValidators");
const deleteAssetRouter = require("./services/delete_asset");
const { router: itemValueRouter } = require("./services/item_value");
const { createMoveOutRouter } = require("./services/move_out");
const {
  createExpenseValidators,
  listExpenseValidators,
  settleExpenseValidators,
} = require("./validators/expenseValidators");
const {
  createRecurringBillValidators,
} = require("./validators/recurringBillValidators");
const { rentSplitValidators } = require("./validators/rentSplitValidators");
const {
  householdIdValidators,
  memberBalanceValidators,
} = require("./validators/balanceValidators");
const {
  loadHouseholdBalances,
  buildDebts,
} = require("./services/balanceService");

const app = express();

app.use(express.json());
app.use(purchaseAssetRouter);
app.use(editAssetRouter);
app.use(deleteAssetRouter);
app.use(itemValueRouter);
app.use(createMoveOutRouter());

app.get("/api/households", (req, res) => {
  res.json(households);
});
app.get("/api/expenses", (req, res) => {
  res.json(expenses);
});
app.post("/api/expenses", (req, res) => {
  const { name, description, price } = req.body || {};
  if (!name || !description || !price) {
    return res
      .status(400)
      .json({ error: "name, description, and price are required" });
  }
  res.status(201).json({
    id: expenses.length + 1,
    name: String(name).trim(),
    description: String(description).trim(),
    price: Number(price),
  });
});

app.use("/api/protocols", protocolsRouter);
app.get("/api/households/:householdId/activity", async (req, res, next) => {
  const householdId = Number(req.params.householdId);

  if (!Number.isInteger(householdId)) {
    return res.status(400).json({
      error: "householdId must be a number",
    });
  }

  try {
    const result = await getHouseholdActivity(householdId);

    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

app.post("/api/login", loginValidators, async (req, res, next) => {
  try {
    const user = await authService.loginUser(req.body.email, req.body.password);

    if (!user) {
      return res.status(401).json({
        error: "Incorrect email or password",
      });
    }

    return res.json({ user, token: signToken(user) });
  } catch (error) {
    return next(error);
  }
});

// Forgot password: makes a one-time reset link that works for 30 minutes.
// There is no email service yet, so the link is printed in the back-end terminal instead of emailed.
app.post("/api/forgot-password", forgotPasswordValidators, async (req, res) => {
  try {
    const result = await passwordResetService.requestPasswordReset(req.body.email);

    if (result) {
      const frontEnd = process.env.FRONT_END_URL || "http://localhost:5173";
      console.log(
        `Password reset link for ${req.body.email} (works for ${passwordResetService.RESET_LINK_MINUTES} minutes): ${frontEnd}/reset-password?token=${result.token}`,
      );
    }

    // same answer either way, so nobody can use this page to find out which emails have accounts
    return res.json({
      message: "If an account uses that email, a reset link has been sent.",
    });
  } catch (error) {
    console.error(error);
    return res
      .status(502)
      .json({ error: "Could not start the password reset, please try again" });
  }
});

app.post("/api/reset-password", resetPasswordValidators, async (req, res) => {
  try {
    const result = await passwordResetService.resetPassword(
      req.body.token,
      req.body.password,
    );

    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    return res.json({ message: "Your password has been reset. You can log in now." });
  } catch (error) {
    console.error(error);
    return res
      .status(502)
      .json({ error: "Could not reset the password, please try again" });
  }
});

// Returns the logged-in user. Needs a valid JWT in the Authorization header.
app.get("/api/me", requireAuth, async (req, res, next) => {
  try {
    const user = await authService.getUserById(req.user.id);

    if (!user) {
      return res.status(404).json({ error: "Account not found" });
    }

    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

// Saves changes from the profile page (name and preferred payment) for the logged-in user.
app.patch("/api/me", requireAuth, updateProfileValidators, async (req, res, next) => {
  try {
    const user = await profileService.updateProfile(req.user.id, req.body);

    if (!user) {
      return res.status(404).json({ error: "Account not found" });
    }

    return res.json({ user });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/me/balance", requireAuth, async (req, res, next) => {
  try {
    const result = await overallBalanceService.loadOverallBalance(req.user.id);

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

app.post("/api/register", registerValidators, async (req, res, next) => {
  try {
    const result = await authService.registerUser(req.body);

    if (result.emailTaken) {
      // 409 means the email is already used by another account
      return res.status(409).json({ errors: result.errors });
    }

    return res.status(201).json({ user: result.user, token: result.token });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/households", requireAuth, createHouseholdValidators, async (req, res, next) => {
  try{
    const result = await householdService.createHousehold({ ...req.body, ownerId: req.user.id });
    if (result.errors) {
      return res.status(400).json({ errors: result.errors });
    
    } 

    await User.updateOne(
      { memberId: req.user.id },
      { $addToSet: { householdIds: result.household.household_id } }
    );

    return res.status(201).json(result);
  }catch (error) {
    return next(error);
  }
});
app.get("/api/households/invite/:code", async (req, res, next) => {
  try {
    const household = await householdService.findHouseholdByInviteCode(
      req.params.code,
    );

    if (!household) {
      return res.status(404).json({ error: "That invite code is not valid." });
    }

    return res.json({
      household: {
        household_id: household.householdId,
        household_name: household.name,
        address: household.address,
        invite_code: household.inviteCode,
        member_count: household.members_ids.length,
      },
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/my-households", requireAuth, async (req, res, next) => {
  try {
    const households = await householdService.findHouseholdsForMember(req.user.id);
    return res.json(households);
  } catch (error) {
    return next(error);
  }
});

app.post("/api/households/join", requireAuth, joinHouseholdValidators, async (req, res, next) => {
  try {
    const household = await householdService.joinHousehold(req.body.inviteCode, req.user.id);
    if (!household) {
      return res.status(404).json({ error: "That invite code is not valid." });
    }
    await User.updateOne(
      { memberId: req.user.id },
      { $addToSet: { householdIds: household.householdId } }
    );
    return res.json({
      household: {
        household_id: household.householdId,
        household_name: household.name,
        member_count: household.members_ids.length,
      },
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/households/:householdId/members", requireAuth, async (req, res, next) => {
  try {
    const householdId = Number(req.params.householdId);
    if (!Number.isInteger(householdId)) {
      return res.status(400).json({ error: "householdId must be a number" });
    }
    const users = await User.find({ householdIds: householdId }).lean();
    return res.json(
      users.map((u) => ({ id: u.memberId, first_name: u.firstName, last_name: u.lastName }))
    );
  } catch (error) {
    return next(error);
  }
});

app.get("/api/households/:householdId", requireAuth, async (req, res, next) => {
  try {
    const householdId = Number(req.params.householdId);
    if (!Number.isInteger(householdId)) {
      return res.status(400).json({ error: "householdId must be a number" });
    }
    const isMember = await User.exists({ memberId: req.user.id, householdIds: householdId });
    if (!isMember) {
      return res.status(403).json({ error: "Only members of this household can view it." });
    }

    const household = await householdService.findHouseholdById(householdId);
    if (!household) {
      return res.status(404).json({ error: "Household not found." });
    }

    return res.json({
      household_id: household.householdId,
      name: household.name,
      address: household.address,
      invite_code: household.inviteCode,
    });
  } catch (error) {
    return next(error);
  }
});

app.delete(
  "/api/households/:householdId/members/:memberId",
  requireAuth,
  removeRoommateValidators,
  async (req, res, next) => {
    try {
      // the person removing is whoever is logged in, taken from their JWT
      const result = await roommateService.removeRoommate(
        {
          householdId: req.params.householdId,
          memberId: req.params.memberId,
          requesterId: req.user.id,
        },
        {
          // block the removal while the roommate still owes or is owed money
          loadBalances: async (householdId) => {
            const result = await loadHouseholdBalances(householdId, req.user.id);

            if (result.error) {
              throw new Error(result.error);
            }

            if (!result.balances.some(({ memberId }) => memberId === Number(req.params.memberId))) {
              throw new Error("Could not verify the roommate's balance");
            }

            return Object.fromEntries(
              result.balances.map(({ memberId, owes }) => [memberId, owes]),
            );
          },
        },
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json({ removed: result.removed });
    } catch (error) {
      return next(error);
    }
  },
);

app.get(
  "/api/households/:householdId/balances",
  requireAuth,
  householdIdValidators,
  async (req, res, next) => {
    try {
      const result = await loadHouseholdBalances(
        req.params.householdId,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.get(
  "/api/households/:householdId/debts",
  requireAuth,
  householdIdValidators,
  async (req, res, next) => {
    try {
      const result = await loadHouseholdBalances(
        req.params.householdId,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json({
        householdId: result.householdId,
        debts: buildDebts(result.balances),
      });
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  "/api/households/:householdId/settle",
  requireAuth,
  settlePaymentValidators,
  async (req, res, next) => {
    try {
      const result = await loadHouseholdBalances(
        req.params.householdId,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      const { fromMemberId, toMemberId } = req.body;
      const amount = Math.round(req.body.amount * 100) / 100;

      if (fromMemberId !== req.user.id) {
        return res.status(403).json({
          error: "You can only record payments made by yourself",
        });
      }

      const payer = result.balances.find(
        (balance) => balance.memberId === fromMemberId,
      );
      const payee = result.balances.find(
        (balance) => balance.memberId === toMemberId,
      );

      if (!payer || !payee) {
        return res.status(404).json({
          error: "Both people must be members of this household",
        });
      }

      if (payer.owes <= 0) {
        return res.status(400).json({
          error: `${payer.name} does not owe anything`,
        });
      }

      const matchingDebt = buildDebts(result.balances).find(
        (debt) =>
          debt.fromMemberId === fromMemberId &&
          debt.toMemberId === toMemberId,
      );

      if (!matchingDebt) {
        return res.status(400).json({
          error: `${payer.name} does not currently owe ${payee.name}`,
        });
      }

      if (amount > matchingDebt.amount) {
        return res.status(400).json({
          error: `${payer.name} only owes ${payee.name} $${matchingDebt.amount.toFixed(2)}`,
        });
      }

      const payment = await paymentService.savePayment(
        req.params.householdId,
        { fromMemberId, toMemberId, amount },
      );

      return res.status(201).json({
        status: "success",
        message: `${payer.name} paid ${payee.name} $${amount.toFixed(2)}`,
        payment,
      });
    } catch (error) {
      console.error(error);

      return res.status(502).json({
        error: "Could not save the payment, please try again",
      });
    }
  },
);

app.get(
  "/api/households/:householdId/members/:memberId/balance",
  requireAuth,
  memberBalanceValidators,
  async (req, res, next) => {
    try {
      const result = await loadHouseholdBalances(
        req.params.householdId,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      const balance = result.balances.find(
        (item) => item.memberId === req.params.memberId,
      );

      if (!balance) {
        return res.status(404).json({
          error: "Member not found in this household",
        });
      }

      return res.json(balance);
    } catch (error) {
      return next(error);
    }
  },
);


app.get(
  "/api/households/:householdId/recurring-bills",
  async (req, res, next) => {
    try {
      const result = await recurringBillService.listRecurringBills(
        req.params.householdId,
      );

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  "/api/households/:householdId/recurring-bills",
  requireAuth,
  createRecurringBillValidators,
  async (req, res, next) => {
    try {
      const result = await recurringBillService.createRecurringBill(
        req.params.householdId,
        req.body,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.get("/api/households/:householdId/rent-split", async (req, res, next) => {
  try {
    const result = await rentSplitService.getSavedRentSplit(
      req.params.householdId,
    );

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

app.post(
  "/api/households/:householdId/rent-split",
  rentSplitValidators,
  async (req, res, next) => {
    try {
      const result = await rentSplitService.saveRentSplit(
        req.params.householdId,
        req.body || {},
      );

      if (result.errors) {
        return res.status(400).json({ errors: result.errors });
      }

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.get(
  "/api/households/:householdId/expenses",
  requireAuth,
  listExpenseValidators,
  async (req, res, next) => {
    try {
      const result = await expenseService.listHouseholdExpenses(
        req.params.householdId,
      );

      const isMember = result.members.some(
        (member) => member.id === req.user.id,
      );

      if (!isMember) {
        return res.status(403).json({
          error: "You are not a member of this household",
        });
      }

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  "/api/households/:householdId/expenses",
  requireAuth,
  createExpenseValidators,
  async (req, res, next) => {
    try {
      const result = await expenseService.createHouseholdExpense(
        req.params.householdId,
        req.body,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.post(
  "/api/households/:householdId/expenses/:expenseId/settlements",
  requireAuth,
  settleExpenseValidators,
  async (req, res, next) => {
    try {
      const result = await expenseService.settleExpense(
        req.params.householdId,
        req.params.expenseId,
        req.user.id,
      );

      if (result.error) {
        return res.status(result.status).json({ error: result.error });
      }

      return res.json(result);
    } catch (error) {
      return next(error);
    }
  },
);

app.use((error, req, res, next) => {
  console.error(error);
  res.status(502).json({
    error: "Could not load activity data",
  });
});

app.use(express.static(path.join(__dirname, "../front-end/dist")));

module.exports = app;
