function cleanNumber(value, allowZero) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n >= 100000000) return null;
  if (allowZero ? n < 0 : n <= 0) return null;
  return Math.round(n * 100) / 100;
}

function cleanItems(items, max = 100) {
  if (!Array.isArray(items)) return [];
  return items
    .slice(0, max)
    .map((it) => ({
      name: String((it && it.name) || '').trim().slice(0, 150),
      quantity: cleanNumber(it && it.quantity, false),
      price: cleanNumber(it && it.price, true),
    }))
    .filter((it) => it.name);
}

module.exports = { cleanItems };