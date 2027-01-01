// Break-even sums. Money in dollars. Returns { error } instead of a number when there is no sensible answer.
(function (root) {
  const up = (x) => Math.ceil(x - 1e-9);
  function breakEven({ price, ingredient, days, rent, staff, other, pay }) {
    const all = [price, ingredient, days, rent, staff, other, pay];
    if (all.some((v) => typeof v !== "number" || !Number.isFinite(v) || v < 0)) return { error: "missing" };
    if (!price || days < 1 || days > 31) return { error: "missing" };
    const margin = price - ingredient;
    if (margin <= 0) return { error: "loss" };
    const fixed = rent + staff + other + pay;
    return { margin, fixed, perDay: up(fixed / margin / days), perMonth: up(fixed / margin) };
  }
  // Extra dishes a day needed to earn back a one-off cost within some months.
  const payback = (cost, margin, days, months) => up(cost / margin / days / months);
  root.StallCalc = { breakEven, payback };
})(globalThis);
