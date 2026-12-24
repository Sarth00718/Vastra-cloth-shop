import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { LuUpload, LuX } from "react-icons/lu";
import { Panel } from "../boutique/UI";
import { money } from "../boutique/catalog";
import { afterSalesService } from "../services/afterSalesService";

const RETURN_REASONS = [
  "Size or fit issue",
  "Received damaged item",
  "Colour or fabric mismatch",
  "Missing accessory / wrong item",
  "Quality not as expected",
  "Other",
];

const EXCHANGE_REASONS = [
  "Need a different size",
  "Prefer a different colour",
  "Received wrong size",
  "Damaged piece replacement",
  "Other",
];

function getEligibleQty(order, item) {
  const key = `${item._id}::${item.size}`;
  let committed = Number(item.cancelledQuantity || 0);
  for (const r of order.returns || []) {
    if (r.status === "Rejected") continue;
    for (const ri of r.items || []) {
      if (`${ri._id}::${ri.size}` === key) committed += Number(ri.quantity || 0);
    }
  }
  for (const ex of order.exchanges || []) {
    if (["Rejected", "Cancelled"].includes(ex.status)) continue;
    const oi = ex.originalItem;
    if (oi && `${oi._id}::${oi.size}` === key) {
      committed += Number(oi.quantity || 0);
    }
  }
  return Math.max(0, Number(item.quantity || 0) - committed);
}

export default function AfterSalesModal({
  type,
  order,
  products,
  onClose,
  onUpdated,
}) {
  const isReturn = type === "return";
  const reasons = isReturn ? RETURN_REASONS : EXCHANGE_REASONS;

  const eligibleItems = useMemo(
    () =>
      (order.items || [])
        .map((it) => ({ ...it, maxQty: getEligibleQty(order, it) }))
        .filter((it) => it.maxQty > 0),
    [order],
  );

  const [qtys, setQtys] = useState(() =>
    Object.fromEntries(
      eligibleItems.map((it, idx) => [
        `${it._id}::${it.size}`,
        idx === 0 ? 1 : 0,
      ]),
    ),
  );
  const [selectedOrigKey, setSelectedOrigKey] = useState(
    eligibleItems[0] ? `${eligibleItems[0]._id}::${eligibleItems[0].size}` : "",
  );
  const [exchangeQty, setExchangeQty] = useState(1);

  const selectedOrig =
    eligibleItems.find((it) => `${it._id}::${it.size}` === selectedOrigKey) ||
    eligibleItems[0];

  const [replacementId, setReplacementId] = useState(
    () => selectedOrig?._id || "",
  );

  const replacementOptions = useMemo(() => {
    if (!selectedOrig) return [];
    const baseProd = products.find((p) => p._id === selectedOrig._id);
    return products.filter(
      (p) =>
        !p.tags?.includes("sample") &&
        (p._id === selectedOrig._id ||
          (baseProd &&
            p.category === baseProd.category &&
            p.subCategory === baseProd.subCategory)),
    );
  }, [products, selectedOrig]);

  const replacementProduct =
    replacementOptions.find((p) => p._id === replacementId) ||
    products.find((p) => p._id === replacementId);

  const availableSizes = useMemo(() => {
    if (!replacementProduct) return [];
    return (replacementProduct.sizes || []).filter(
      (s) =>
        !(
          replacementProduct._id === selectedOrig?._id &&
          s === selectedOrig?.size
        ),
    );
  }, [replacementProduct, selectedOrig]);

  const [replacementSize, setReplacementSize] = useState(
    () => availableSizes[0] || "",
  );

  const [reason, setReason] = useState(reasons[0]);
  const [comments, setComments] = useState("");
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - images.length);
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = await afterSalesService.uploadImages(files);
      setImages((prev) => [...prev, ...urls].slice(0, 4));
      toast.success("Photos uploaded");
    } catch {
      toast.error("Could not upload images");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const priceDiff =
    !isReturn && selectedOrig && replacementProduct
      ? (Number(replacementProduct.price || 0) -
          Number(selectedOrig.price || 0)) *
        exchangeQty
      : 0;

  const submit = async () => {
    if (isReturn) {
      const items = eligibleItems
        .map((it) => {
          const q = Number(qtys[`${it._id}::${it.size}`] || 0);
          return q > 0 ? { _id: it._id, size: it.size, quantity: q } : null;
        })
        .filter(Boolean);
      if (!items.length) {
        toast.error("Select at least one item to return");
        return;
      }
      setBusy(true);
      try {
        const res = await afterSalesService.createReturn(order._id, {
          items,
          reason,
          comments,
          images,
        });
        toast.success("Return request submitted");
        onUpdated(res.order);
        onClose();
      } catch (err) {
        toast.error(err.response?.data?.message || "Return request failed");
      } finally {
        setBusy(false);
      }
    } else {
      if (!selectedOrig || !replacementProduct || !replacementSize) {
        toast.error("Choose a replacement product and size");
        return;
      }
      setBusy(true);
      try {
        const res = await afterSalesService.createExchange(order._id, {
          originalItem: {
            _id: selectedOrig._id,
            size: selectedOrig.size,
            quantity: exchangeQty,
          },
          replacementProductId: replacementProduct._id,
          replacementSize,
          reason,
          comments,
          images,
        });
        toast.success("Exchange requested · Replacement stock reserved");
        onUpdated(res.order);
        onClose();
      } catch (err) {
        toast.error(err.response?.data?.message || "Exchange request failed");
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <Panel
      label={isReturn ? "Return Product" : "Exchange Product"}
      close={() => !busy && onClose()}
    >
      <div className="orderActionModal">
        <p className="vEyebrow">
          Order #{order._id?.slice(-8).toUpperCase()}
        </p>
        <h3>{isReturn ? "Return Product" : "Exchange Product"}</h3>

        {eligibleItems.length === 0 ? (
          <p>No remaining items are eligible on this order.</p>
        ) : isReturn ? (
          <div className="partialCancelList">
            {eligibleItems.map((it) => {
              const k = `${it._id}::${it.size}`;
              const curr = Number(qtys[k] || 0);
              return (
                <div key={k} className="partialCancelRow">
                  <div>
                    <strong>{it.name}</strong>
                    <span>
                      Size {it.size} · {money(it.price)} · Max {it.maxQty}
                    </span>
                  </div>
                  <div className="qty">
                    <button
                      type="button"
                      disabled={curr <= 0}
                      onClick={() =>
                        setQtys((prev) => ({
                          ...prev,
                          [k]: Math.max(0, curr - 1),
                        }))
                      }
                    >
                      −
                    </button>
                    <span>{curr}</span>
                    <button
                      type="button"
                      disabled={curr >= it.maxQty}
                      onClick={() =>
                        setQtys((prev) => ({
                          ...prev,
                          [k]: Math.min(it.maxQty, curr + 1),
                        }))
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="exchangeFields">
            <label>
              Item to exchange
              <select
                value={selectedOrigKey}
                onChange={(e) => {
                  const key = e.target.value;
                  setSelectedOrigKey(key);
                  const found = eligibleItems.find(
                    (it) => `${it._id}::${it.size}` === key,
                  );
                  if (found) {
                    setReplacementId(found._id);
                    setExchangeQty(1);
                    setReplacementSize("");
                  }
                }}
              >
                {eligibleItems.map((it) => (
                  <option
                    key={`${it._id}::${it.size}`}
                    value={`${it._id}::${it.size}`}
                  >
                    {it.name} (Size {it.size}) · Eligible: {it.maxQty}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Replacement product / colour
              <select
                value={replacementId}
                onChange={(e) => {
                  setReplacementId(e.target.value);
                  setReplacementSize("");
                }}
              >
                {replacementOptions.map((p) => (
                  <option key={p._id} value={p._id} disabled={p.stock < exchangeQty}>
                    {p.name} · {p.color || "Standard"} · {money(p.price)} (
                    {p.stock > 0 ? `${p.stock} in stock` : "Out of stock"})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Replacement size
              <select
                value={replacementSize}
                onChange={(e) => setReplacementSize(e.target.value)}
              >
                <option value="">Choose size</option>
                {availableSizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            {selectedOrig && replacementProduct && (
              <p className="refundPreview">
                {priceDiff === 0
                  ? "Even exchange — no price difference."
                  : priceDiff > 0
                    ? `Price difference: +${money(priceDiff)} (payable on replacement delivery).`
                    : `Price difference: ${money(Math.abs(priceDiff))} refund after inspection.`}
              </p>
            )}
          </div>
        )}

        <div className="cancelReasonWrap">
          <label>Reason</label>
          <div className="cancelReasonChips">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                className={reason === r ? "active" : ""}
                onClick={() => setReason(r)}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={2}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Additional comments (optional)..."
        />

        <div className="evidenceUploadWrap">
          <label className="vOutlineBtn sm">
            <LuUpload /> {uploading ? "Uploading..." : "Upload Photos (max 4)"}
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              disabled={uploading || images.length >= 4}
              onChange={handleUpload}
            />
          </label>
          {images.length > 0 && (
            <div className="evidenceThumbs">
              {images.map((url) => (
                <div key={url} className="evidenceThumb">
                  <img src={url} alt="Uploaded evidence" />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() =>
                      setImages((prev) => prev.filter((u) => u !== url))
                    }
                  >
                    <LuX />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modalBtns">
          <button
            type="button"
            className="vOutlineBtn"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="cta"
            disabled={busy || uploading || eligibleItems.length === 0}
            onClick={submit}
          >
            {busy
              ? "Submitting..."
              : isReturn
                ? "Submit Return"
                : "Request Exchange"}
          </button>
        </div>
      </div>
    </Panel>
  );
}
