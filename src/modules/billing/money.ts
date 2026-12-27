export function toMinorUnits(amount: number) {
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001
  ) {
    throw new RangeError("Amount must be non-negative with at most two decimal places.");
  }
  return Math.round(amount * 100);
}

export function fromMinorUnits(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError("Minor-unit amount must be a non-negative safe integer.");
  }
  return (amount / 100).toFixed(2);
}

export function outstandingMinorUnits(total: number, paid: number, refunded: number) {
  for (const amount of [total, paid, refunded]) {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new RangeError("Invoice balances must be non-negative safe integer minor units.");
    }
  }
  return Math.max(0, total - paid + refunded);
}
