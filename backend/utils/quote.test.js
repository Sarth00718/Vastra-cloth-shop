import test from "node:test";
import assert from "node:assert/strict";
import { quote } from "./quote.js";
const product = { _id: "1", sizes: ["S", "M"], stock: 2, price: 500 };
const line = { _id: "1", size: "S", quantity: 1, price: 1 };
test("Database price overrides browser price and shipping is computed", () => {
  assert.equal(quote([line], [product]).amount, 510);
  assert.equal(quote([line, line], [product]).amount, 1000);
  assert.equal(quote([line], [product]).items[0].price, 500);
});
for (const change of [
  { quantity: 0 },
  { quantity: 1.5 },
  { quantity: -1 },
  { size: "XXL" },
  { _id: "missing" },
]) {
  test("Reject " + JSON.stringify(change), () =>
    assert.throws(() => quote([{ ...line, ...change }], [product])),
  );
}
test("Aggregate stock across sizes", () =>
  assert.throws(() =>
    quote([line, { ...line, size: "M", quantity: 2 }], [product]),
  ));
