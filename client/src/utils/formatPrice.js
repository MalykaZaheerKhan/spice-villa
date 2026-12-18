// formatPrice.js - shows a number as a price, e.g. 1500 -> "Rs. 1,500"
function formatPrice(amount) {
  return 'Rs. ' + Number(amount).toLocaleString('en-PK');
}

export default formatPrice;