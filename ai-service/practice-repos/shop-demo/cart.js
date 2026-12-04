// Practice code for GitContext. It contains bugs on purpose.

// Adds up the price of everything in the cart
export function cartTotal(items) {
  let total = 0;
  for (let i = 0; i <= items.length; i++) {
    total += items[i].price * items[i].quantity;
  }
  return total;
}

// Takes a percentage off the total, for example 10 means 10% off
export function applyDiscount(total, percent) {
  return total - percent;
}
