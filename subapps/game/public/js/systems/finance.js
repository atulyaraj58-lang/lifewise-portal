/**
 * Module 5 — Virtual Indian Financial Ecosystem
 * Savings, Cash, UPI, Debit/Credit Card, CIBIL (300-900), FD, SIP/MF, Stocks, Gold, Bonds, Loans/EMI, Tax & Insurance.
 */

export function createFinanceSystem() {
  const state = {
    cash: 3500,
    bankBalance: 18500,
    cibil: 725,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    creditCardLimit: 30000,
    creditCardBill: 0,
    fdPrincipal: 0,
    fdRate: 0.071,
    sipMonthly: 0,
    mutualFunds: 0,
    stocks: {
      NIFTY50: { name: "Nifty 50 Index ETF", price: 245, units: 0 },
      TECHIND: { name: "Bharat Digital Corp", price: 1120, units: 0 },
      GREENPWR: { name: "Surya Green Energy", price: 480, units: 0 },
    },
    goldGrams: 0,
    goldPricePerGram: 7400,
    bondsValue: 0,
    loanPrincipal: 0,
    loanEmi: 0,
    healthInsuranceActive: false,
    termInsuranceActive: false,
    taxPaidTotal: 0,
    ledger: [
      { day: 1, label: "Opening Savings Deposit", amount: 18500, mode: "Bank", type: "credit" },
    ],
  };

  function record(day, label, amount, mode, type) {
    state.ledger.unshift({ day, label, amount: Math.round(amount), mode, type });
    if (state.ledger.length > 60) state.ledger.length = 60;
    if (type === "debit") state.monthlyExpenses += Math.round(amount);
    if (type === "credit") state.monthlyIncome += Math.round(amount);
  }

  function payUPI(day, label, amount) {
    if (amount <= 0) return { ok: false, msg: "Amount must be positive." };
    if (state.bankBalance < amount) return { ok: false, msg: "Insufficient bank balance for UPI." };
    state.bankBalance -= amount;
    record(day, label, amount, "UPI", "debit");
    return { ok: true, msg: `Paid ₹${amount.toLocaleString("en-IN")} via UPI.` };
  }

  function payCash(day, label, amount) {
    if (state.cash < amount) return { ok: false, msg: "Not enough cash in wallet. Visit ATM!" };
    state.cash -= amount;
    record(day, label, amount, "Cash", "debit");
    return { ok: true, msg: `Paid ₹${amount.toLocaleString("en-IN")} cash.` };
  }

  function paySmart(day, label, amount, prefer = "upi") {
    if (prefer === "cash" && state.cash >= amount) return payCash(day, label, amount);
    if (state.bankBalance >= amount) return payUPI(day, label, amount);
    if (state.cash >= amount) return payCash(day, label, amount);
    return { ok: false, msg: `Need ₹${amount.toLocaleString("en-IN")} in Bank or Cash.` };
  }

  function payCreditCard(day, label, amount) {
    if (state.creditCardBill + amount > state.creditCardLimit) {
      return { ok: false, msg: "Exceeds ₹30,000 credit limit." };
    }
    state.creditCardBill += amount;
    record(day, `${label} (Card)`, amount, "Credit Card", "debit");
    return { ok: true, msg: `Charged ₹${amount.toLocaleString("en-IN")} to Credit Card.` };
  }

  function settleCreditCard(day, payFull = true) {
    if (state.creditCardBill <= 0) return { ok: false, msg: "Credit card bill is already ₹0." };
    const amt = payFull ? state.creditCardBill : Math.max(500, Math.round(state.creditCardBill * 0.05));
    if (state.bankBalance < amt) return { ok: false, msg: "Insufficient bank balance." };
    state.bankBalance -= amt;
    state.creditCardBill -= amt;
    if (payFull) {
      state.cibil = Math.min(900, state.cibil + 8);
      record(day, "Credit Card Full Settlement", amt, "UPI", "debit");
      return { ok: true, msg: `Settled full ₹${amt.toLocaleString("en-IN")}. Zero interest charged; CIBIL +8!` };
    }
    const interest = Math.round(state.creditCardBill * 0.035);
    state.creditCardBill += interest;
    state.cibil = Math.max(300, state.cibil - 6);
    record(day, "Credit Card Minimum Due", amt, "UPI", "debit");
    return { ok: true, msg: `Paid Minimum Due ₹${amt}. Remaining balance drew ₹${interest} (3.5%/mo) interest!` };
  }

  function atmWithdraw(day, amount) {
    if (amount <= 0 || state.bankBalance < amount) return { ok: false, msg: "Insufficient bank balance." };
    state.bankBalance -= amount;
    state.cash += amount;
    record(day, "ATM Cash Withdrawal", amount, "Debit Card", "transfer");
    return { ok: true, msg: `Withdrew ₹${amount.toLocaleString("en-IN")} cash.` };
  }

  function atmDeposit(day, amount) {
    if (amount <= 0 || state.cash < amount) return { ok: false, msg: "Insufficient cash in hand." };
    state.cash -= amount;
    state.bankBalance += amount;
    record(day, "Bank Cash Deposit", amount, "Bank", "credit");
    return { ok: true, msg: `Deposited ₹${amount.toLocaleString("en-IN")} to Savings.` };
  }

  function openFD(day, amount) {
    if (amount < 5000 || state.bankBalance < amount) return { ok: false, msg: "Minimum FD is ₹5,000 from bank balance." };
    state.bankBalance -= amount;
    state.fdPrincipal += amount;
    record(day, "Fixed Deposit (7.1% p.a.)", amount, "Bank", "invest");
    return { ok: true, msg: `Created ₹${amount.toLocaleString("en-IN")} Fixed Deposit at 7.1% p.a.` };
  }

  function breakFD(day) {
    if (state.fdPrincipal <= 0) return { ok: false, msg: "No active FD." };
    const amt = state.fdPrincipal;
    state.fdPrincipal = 0;
    state.bankBalance += amt;
    record(day, "FD Liquidated to Savings", amt, "Bank", "credit");
    return { ok: true, msg: `Credited ₹${amt.toLocaleString("en-IN")} back to Savings.` };
  }

  function setSIP(amount) {
    state.sipMonthly = Math.max(0, Math.round(amount));
    return { ok: true, msg: state.sipMonthly > 0 ? `Active SIP set to ₹${state.sipMonthly}/cycle.` : "SIP paused." };
  }

  function buyStock(day, sym, qty) {
    const s = state.stocks[sym];
    if (!s || qty <= 0) return { ok: false, msg: "Invalid order." };
    const cost = Math.round(s.price * qty);
    if (state.bankBalance < cost) return { ok: false, msg: `Need ₹${cost.toLocaleString("en-IN")} in bank.` };
    state.bankBalance -= cost;
    s.units += qty;
    record(day, `Bought ${qty} ${sym}`, cost, "Demat", "invest");
    return { ok: true, msg: `Purchased ${qty} units of ${sym} for ₹${cost.toLocaleString("en-IN")}.` };
  }

  function sellStock(day, sym, qty) {
    const s = state.stocks[sym];
    if (!s || qty <= 0 || s.units < qty) return { ok: false, msg: "Insufficient units." };
    const proceeds = Math.round(s.price * qty);
    s.units -= qty;
    state.bankBalance += proceeds;
    record(day, `Sold ${qty} ${sym}`, proceeds, "Demat", "credit");
    return { ok: true, msg: `Sold ${qty} ${sym} for ₹${proceeds.toLocaleString("en-IN")}.` };
  }

  function buyGold(day, grams) {
    const cost = Math.round(grams * state.goldPricePerGram);
    if (grams <= 0 || state.bankBalance < cost) return { ok: false, msg: "Insufficient bank balance." };
    state.bankBalance -= cost;
    state.goldGrams += grams;
    record(day, `Digital Gold (${grams}g)`, cost, "UPI", "invest");
    return { ok: true, msg: `Bought ${grams}g Digital Gold for ₹${cost.toLocaleString("en-IN")}.` };
  }

  function buyBonds(day, amount) {
    if (amount < 1000 || state.bankBalance < amount) return { ok: false, msg: "Minimum ₹1,000 required." };
    state.bankBalance -= amount;
    state.bondsValue += amount;
    record(day, "RBI/Govt Bond Allocation", amount, "Bank", "invest");
    return { ok: true, msg: `Allocated ₹${amount.toLocaleString("en-IN")} into Govt Bonds.` };
  }

  function takeLoan(day, amount) {
    if (state.cibil < 650) return { ok: false, msg: "CIBIL below 650 — loan rejected by bank." };
    if (amount < 10000 || amount > 500000) return { ok: false, msg: "Loan range: ₹10,000 – ₹5,00,000." };
    state.bankBalance += amount;
    state.loanPrincipal += Math.round(amount * 1.12);
    state.loanEmi = Math.max(state.loanEmi, Math.round((amount * 1.12) / 12));
    record(day, "Personal Loan Disbursal", amount, "Bank", "credit");
    return { ok: true, msg: `Disbursed ₹${amount.toLocaleString("en-IN")} (EMI: ₹${state.loanEmi.toLocaleString("en-IN")}).` };
  }

  function depositSalary(day, gross, tax, pf) {
    const net = gross - tax - pf;
    state.bankBalance += net;
    state.taxPaidTotal += tax;
    state.mutualFunds += pf; // Tracks EPF/retirement accumulation
    record(day, `Salary Credit (Net after TDS ₹${tax} & PF ₹${pf})`, net, "NEFT", "credit");
    return net;
  }

  function tickDailyMarketAndCycle(day) {
    // Market tick
    for (const key of Object.keys(state.stocks)) {
      const s = state.stocks[key];
      const delta = 1 + (Math.random() - 0.48) * 0.045;
      s.price = Math.max(50, Math.round(s.price * delta));
    }
    state.goldPricePerGram = Math.round(state.goldPricePerGram * (1 + (Math.random() - 0.48) * 0.015));

    // Daily FD & bond interest trickle
    if (state.fdPrincipal > 0) state.fdPrincipal += Math.round(state.fdPrincipal * (state.fdRate / 365));
    if (state.bondsValue > 0) state.bondsValue += Math.round(state.bondsValue * (0.074 / 365));
    if (state.mutualFunds > 0) state.mutualFunds = Math.round(state.mutualFunds * (1 + (Math.random() - 0.44) * 0.01));

    // Every 5 in-game days acts as a monthly financial cycle (SIP + EMI + Card check)
    const notes = [];
    if (day % 5 === 0) {
      state.monthlyIncome = 0;
      state.monthlyExpenses = 0;
      if (state.sipMonthly > 0 && state.bankBalance >= state.sipMonthly) {
        state.bankBalance -= state.sipMonthly;
        state.mutualFunds += state.sipMonthly;
        record(day, "Monthly Mutual Fund SIP", state.sipMonthly, "Auto-Debit", "invest");
        notes.push(`SIP ₹${state.sipMonthly.toLocaleString("en-IN")} invested.`);
      }
      if (state.loanPrincipal > 0) {
        const emi = Math.min(state.loanPrincipal, state.loanEmi);
        if (state.bankBalance >= emi) {
          state.bankBalance -= emi;
          state.loanPrincipal -= emi;
          state.cibil = Math.min(900, state.cibil + 5);
          record(day, "Loan EMI Auto-Debit", emi, "ECS", "debit");
          notes.push(`Loan EMI ₹${emi.toLocaleString("en-IN")} paid.`);
        } else {
          state.cibil = Math.max(300, state.cibil - 25);
          notes.push("Missed Loan EMI! CIBIL dropped by 25 points.");
        }
      }
      if (state.healthInsuranceActive && state.bankBalance >= 450) {
        state.bankBalance -= 450;
        record(day, "Health Insurance Premium", 450, "Auto-Debit", "debit");
      }
    }
    return notes;
  }

  function getNetWorth() {
    let stockVal = 0;
    for (const s of Object.values(state.stocks)) stockVal += s.price * s.units;
    const goldVal = state.goldGrams * state.goldPricePerGram;
    return Math.round(
      state.cash + state.bankBalance + state.fdPrincipal + state.mutualFunds + stockVal + goldVal + state.bondsValue - state.loanPrincipal - state.creditCardBill
    );
  }

  return {
    state,
    record,
    payUPI,
    payCash,
    paySmart,
    payCreditCard,
    settleCreditCard,
    atmWithdraw,
    atmDeposit,
    openFD,
    breakFD,
    setSIP,
    buyStock,
    sellStock,
    buyGold,
    buyBonds,
    takeLoan,
    depositSalary,
    tickDailyMarketAndCycle,
    getNetWorth,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
