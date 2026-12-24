import { useContext, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  LuRefreshCw,
  LuShoppingBag,
  LuPackage,
  LuTruck,
  LuCircleCheck,
  LuClock,
  LuSearch,
  LuChevronDown,
  LuChevronUp,
  LuFileText,
  LuX,
  LuRotateCcw,
  LuMapPin,
  LuCreditCard,
  LuCircleAlert,
} from "react-icons/lu";
import { shopDataContext } from "../context/ShopContext";
import { Title, Panel } from "../boutique/UI";
import { money, small } from "../boutique/catalog";
import { orderService } from "../services/orderService";
import { afterSalesService } from "../services/afterSalesService";
import AfterSalesModal from "../components/AfterSalesModal";

const RETURN_STEPS = [
  "Requested",
  "Approved",
  "Pickup Scheduled",
  "Picked Up",
  "Received",
  "Quality Check",
  "Completed",
];

const EXCHANGE_STEPS = [
  "Requested",
  "Approved",
  "Pickup Scheduled",
  "Received",
  "Quality Check",
  "Replacement Shipped",
  "Delivered",
];

function AfterSalesTimeline({ steps, status }) {
  if (status === "Rejected" || status === "Cancelled") {
    return <p className="refundErr">Status: {status}</p>;
  }
  const idx = steps.indexOf(status);
  return (
    <div className="afterSalesTimeline">
      {steps.map((s, i) => (
        <span
          key={s}
          className={`asStep ${i < idx ? "done" : i === idx ? "active" : ""}`}
        >
          {s}
        </span>
      ))}
    </div>
  );
}

const STATUS_STEPS = [
  "Order Placed",
  "Packing",
  "Shipped",
  "Out for delivery",
  "Delivered",
];

const STATUS_ICONS = {
  "Order Placed": LuShoppingBag,
  Packing: LuPackage,
  Shipped: LuTruck,
  "Out for delivery": LuTruck,
  Delivered: LuCircleCheck,
};

const FILTER_OPTIONS = [
  "All",
  "AWAITING_PAYMENT",
  "Order Placed",
  "Packing",
  "Partially Cancelled",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
  "PAYMENT_EXPIRED",
  "Return Requested",
];

const CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better price",
  "Need to change delivery address",
  "Size or style change",
  "Delivery taking too long",
  "Other",
];

function getRefundBadge(status) {
  switch (status) {
    case "processed":
      return { label: "Refunded", tone: "delivered" };
    case "partial":
      return { label: "Partially Refunded", tone: "packing" };
    case "pending":
      return { label: "Refund Pending", tone: "placed" };
    case "failed":
      return { label: "Refund Failed", tone: "cancelled" };
    default:
      return null;
  }
}

function RefundTimeline({ refund }) {
  const stepIndex =
    refund.status === "processed" ? 2 : refund.status === "failed" ? 1 : 1;
  const steps = [
    {
      label: "Initiated",
      state: "done",
    },
    {
      label: refund.status === "failed" ? "Failed" : "Processing",
      state:
        refund.status === "failed"
          ? "failed"
          : stepIndex >= 2
            ? "done"
            : "active",
    },
    {
      label: "Completed",
      state: refund.status === "processed" ? "done" : "",
    },
  ];

  return (
    <div className="refundTimeline">
      {steps.map((s, idx) => (
        <div key={s.label} className={`refundStep ${s.state}`}>
          <div className="refundStepDot" />
          {idx < steps.length - 1 && (
            <div
              className={`refundStepLine ${
                idx < stepIndex && refund.status !== "failed" ? "filled" : ""
              }`}
            />
          )}
          <span className="refundStepLabel">{s.label}</span>
        </div>
      ))}
    </div>
  );
}

function getStatusTone(status) {
  switch (status) {
    case "Delivered":
    case "Returned":
      return "delivered";
    case "Shipped":
    case "Out for delivery":
      return "transit";
    case "Packing":
      return "packing";
    case "Cancelled":
      return "cancelled";
    case "Partially Cancelled":
    case "Return Requested":
    case "Return Approved":
      return "return";
    case "Stock review":
      return "warning";
    default:
      return "placed";
  }
}

function OrderTimeline({ status, cancelledAt, returnRequestedAt }) {
  if (status === "Cancelled" || status === "Return Requested" || status === "Returned") {
    return (
      <div className={`orderStatusNote ${getStatusTone(status)}`}>
        <LuCircleAlert />
        <div>
          <strong>{status}</strong>
          <span>
            {status === "Cancelled" && cancelledAt
              ? `Cancelled on ${new Date(cancelledAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
              : status === "Return Requested" && returnRequestedAt
                ? `Return requested on ${new Date(returnRequestedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
                : "Order status updated"}
          </span>
        </div>
      </div>
    );
  }

  const currentIndex = STATUS_STEPS.indexOf(status);

  return (
    <div className="vTimeline">
      {STATUS_STEPS.map((step, i) => {
        const Icon = STATUS_ICONS[step];
        const isDone = i <= currentIndex;
        const isActive = i === currentIndex;

        return (
          <div
            key={step}
            className={`vStep ${isDone ? "done" : ""} ${isActive ? "active" : ""}`}
          >
            <div className="vStepHead">
              <div className="vStepDot">
                <Icon />
              </div>
              {i < STATUS_STEPS.length - 1 && (
                <div className={`vStepLine ${i < currentIndex ? "filled" : ""}`} />
              )}
            </div>
            <span className="vStepLabel">{step}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function Order() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [expandedId, setExpandedId] = useState(null);
  const [trackingId, setTrackingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [actionModal, setActionModal] = useState(null);
  const [cancelMode, setCancelMode] = useState("full");
  const [cancelQtys, setCancelQtys] = useState({});
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0]);
  const [actionReason, setActionReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [afterSalesModal, setAfterSalesModal] = useState(null);
  const [policy, setPolicy] = useState({
    returnWindowDays: 7,
    exchangeWindowDays: 14,
  });

  const { products } = useContext(shopDataContext);

  const loadOrders = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const list = await orderService.getUserOrders();
      setOrders(Array.isArray(list) ? list : []);
    } catch {
      setLoadError(true);
      toast.error("Failed to load orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    afterSalesService
      .getPolicy()
      .then((p) => p && setPolicy(p))
      .catch(() => {});
  }, []);

  const handleDownloadInvoice = async (order) => {
    if (downloadingId === order._id) return;
    setDownloadingId(order._id);
    try {
      await orderService.downloadInvoicePdf(order);
      toast.success("Invoice PDF downloaded");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not download invoice PDF",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleTrackOrder = async (orderId) => {
    setTrackingId(orderId);
    try {
      const fresh = await orderService.getOrderById(orderId);
      if (fresh) {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? fresh : o)),
        );
        toast.success(`Order status: ${fresh.status}`);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not refresh order");
    } finally {
      setTrackingId(null);
    }
  };

  const handleCheckPayment = async (orderId) => {
    setTrackingId(orderId);
    try {
      const res = await orderService.checkPaymentStatus(orderId);
      if (res.order) {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? res.order : o)),
        );
      }
      toast.success(res.message || "Payment status updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not verify payment");
    } finally {
      setTrackingId(null);
    }
  };

  const handleRetryPayment = async (order) => {
    setTrackingId(order._id);
    try {
      if (!import.meta.env.VITE_RAZORPAY_KEY_ID) {
        throw new Error("Configure Razorpay before paying");
      }
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        });
      }
      const razorpayOrder = await orderService.retryPayment(order._id);
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        name: "VASTRA",
        description: "Order Payment",
        order_id: razorpayOrder.id,
        handler: async (response) => {
          try {
            await orderService.verifyRazorpayPayment(response);
            toast.success("Payment verified! Order confirmed.");
            loadOrders();
          } catch {
            toast.error("Payment verification failed");
          }
        },
        prefill: {
          name: `${order.address?.firstName || ""} ${order.address?.lastName || ""}`.trim(),
          email: order.address?.email,
          contact: order.address?.phone,
        },
        theme: { color: "#7a1025" },
      };
      new window.Razorpay(options).open();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Could not retry payment");
    } finally {
      setTrackingId(null);
    }
  };

  const openCancelModal = (order) => {
    const initial = {};
    for (const item of order.items || []) {
      const rem =
        Number(item.quantity || 0) - Number(item.cancelledQuantity || 0);
      if (rem > 0) initial[`${item._id}::${item.size}`] = 0;
    }
    setCancelQtys(initial);
    setCancelMode("full");
    setSelectedReason(CANCEL_REASONS[0]);
    setActionReason("");
    setActionModal({ type: "cancel", order });
  };

  const handleConfirmAction = async () => {
    if (!actionModal) return;

    const finalReason =
      actionModal.type === "cancel"
        ? selectedReason === "Other"
          ? actionReason.trim() || "Cancelled by customer"
          : actionReason.trim()
            ? `${selectedReason}: ${actionReason.trim()}`
            : selectedReason
        : actionReason.trim() || "Return requested by customer";

    let partialItems = null;
    if (actionModal.type === "cancel" && cancelMode === "partial") {
      partialItems = (actionModal.order.items || [])
        .map((item) => {
          const qty = Number(cancelQtys[`${item._id}::${item.size}`] || 0);
          return qty > 0
            ? { _id: item._id, size: item.size, quantity: qty }
            : null;
        })
        .filter(Boolean);

      if (partialItems.length === 0) {
        toast.error("Select at least one item quantity to cancel");
        return;
      }
    }

    setActionBusy(true);
    try {
      const res =
        actionModal.type === "cancel"
          ? await orderService.cancelOrder(
              actionModal.order._id,
              finalReason,
              partialItems,
            )
          : await orderService.returnOrder(actionModal.order._id, finalReason);

      if (res.order) {
        setOrders((prev) =>
          prev.map((o) => (o._id === res.order._id ? res.order : o)),
        );
      }
      if (actionModal.type === "cancel" && res.refundInitiated) {
        toast.success(
          `Cancelled · Refund of ${money(res.refundAmount)} initiated`,
        );
      } else {
        toast.success(
          res.message ||
            (actionModal.type === "cancel"
              ? "Order cancelled"
              : "Return requested"),
        );
      }
      setActionModal(null);
      setActionReason("");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not complete request",
      );
    } finally {
      setActionBusy(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "All" && order.status !== statusFilter) return false;
      if (!q) return true;
      const idMatch = order._id?.toLowerCase().includes(q);
      const itemMatch = order.items?.some((item) =>
        item.name?.toLowerCase().includes(q),
      );
      return idMatch || itemMatch;
    });
  }, [orders, search, statusFilter]);

  return (
    <main className="v wrap page ordersPage">
      <Title>My Orders</Title>

      {/* Search & Status Filters */}
      {!loading && !loadError && orders.length > 0 && (
        <div className="ordersToolbar">
          <div className="ordersSearch">
            <LuSearch />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by order ID or piece name..."
              aria-label="Search orders"
            />
          </div>

          <div className="ordersFilters" role="tablist" aria-label="Filter orders by status">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                role="tab"
                aria-selected={statusFilter === opt}
                className={statusFilter === opt ? "active" : ""}
                onClick={() => setStatusFilter(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading ? (
        <div className="ordersSkeletonList">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="orderSkeletonCard" />
          ))}
        </div>
      ) : loadError ? (
        <div className="vEmptyCard">
          <LuCircleAlert />
          <h3>Unable to load your orders</h3>
          <p>Please check your connection and try again.</p>
          <button type="button" className="cta" onClick={loadOrders}>
            Retry
          </button>
        </div>
      ) : orders.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="vEmptyCard"
        >
          <LuPackage />
          <h3>No orders yet</h3>
          <p>
            Once you place an order, you can track its craftsmanship, shipping,
            and delivery here.
          </p>
          <Link className="cta" to="/collections">
            Explore collections
          </Link>
        </motion.div>
      ) : filteredOrders.length === 0 ? (
        <div className="vEmptyCard">
          <LuSearch />
          <h3>No matching orders</h3>
          <p>Try adjusting your search or status filter.</p>
          <button
            type="button"
            className="cta"
            onClick={() => {
              setSearch("");
              setStatusFilter("All");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.06 } },
          }}
          className="ordersList"
        >
          {filteredOrders.map((order, orderIdx) => {
            const isExpanded = expandedId === order._id;
            const isPendingOnline =
              order.paymentMethod === "Razorpay" &&
              !order.payment &&
              order.paymentStatus !== "PAID" &&
              ["AWAITING_PAYMENT", "PAYMENT_EXPIRED"].includes(order.status);
            const isAwaitingPayment =
              order.status === "AWAITING_PAYMENT" && !order.payment;
            const canCancel = [
              "AWAITING_PAYMENT",
              "Order Placed",
              "Packing",
              "Partially Cancelled",
            ].includes(order.status);
            const deliveredTs = Number(
              order.deliveredAt ||
                (order.updatedAt ? new Date(order.updatedAt).getTime() : 0) ||
                order.date ||
                0,
            );
            const daysSinceDelivery = deliveredTs
              ? (Date.now() - deliveredTs) / (24 * 60 * 60 * 1000)
              : Infinity;
            const canReturn =
              ["Delivered", "Return Requested"].includes(order.status) &&
              daysSinceDelivery <= policy.returnWindowDays;
            const canExchange =
              ["Delivered", "Return Requested"].includes(order.status) &&
              daysSinceDelivery <= policy.exchangeWindowDays;
            const itemsSubtotal = (order.items || []).reduce(
              (sum, item) =>
                sum + Number(item.price || 0) * Number(item.quantity || 1),
              0,
            );
            const shippingFee = Math.max(
              0,
              Number(order.amount || 0) - itemsSubtotal,
            );

            return (
              <motion.article
                key={order._id || orderIdx}
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: { opacity: 1, y: 0 },
                }}
                className="orderCard"
              >
                {/* Header */}
                <div className="orderCardHead">
                  <div className="orderIdGroup">
                    <span className="orderId">
                      Order #{order._id?.slice(-8).toUpperCase()}
                    </span>
                    <span className="orderDate">
                      Placed on{" "}
                      {new Date(order.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  <div className="orderBadges">
                    <span className={`statusBadge ${getStatusTone(order.status)}`}>
                      {order.status}
                    </span>
                    {(() => {
                      const rb = getRefundBadge(order.refundStatus);
                      return rb ? (
                        <span className={`statusBadge ${rb.tone}`}>
                          {rb.label}
                        </span>
                      ) : null;
                    })()}
                    <span className={`payBadge ${order.payment ? "paid" : "pending"}`}>
                      {order.payment ? (
                        <>
                          <LuCircleCheck /> Paid
                        </>
                      ) : (
                        <>
                          <LuClock />{" "}
                          {order.paymentMethod === "COD"
                            ? "Cash Due"
                            : order.paymentStatus === "EXPIRED"
                              ? "Payment Expired"
                              : order.paymentStatus === "FAILED"
                                ? "Payment Failed"
                                : "Payment Pending"}
                        </>
                      )}
                    </span>
                    <strong className="orderAmount">
                      <small style={{ fontSize: 10, fontFamily: "inherit", color: "#796860", marginRight: 6, fontWeight: 600 }}>
                        {order.payment ? "Paid" : "Due"}
                      </small>
                      {money(order.amount)}
                    </strong>
                  </div>
                </div>

                {/* Items */}
                <div className="orderItems">
                  {(order.items || []).map((item, itemIdx) => {
                    const productData = products.find(
                      (p) => p._id === item._id,
                    );
                    const img = item.image1 || productData?.image1;
                    return (
                      <div key={itemIdx} className="orderItemRow">
                        <Link
                          to={`/productdetails/${item._id}`}
                          className="orderThumb"
                        >
                          {img && (
                            <img
                              src={small(img)}
                              alt={item.name}
                              referrerPolicy="no-referrer-when-downgrade"
                            />
                          )}
                        </Link>
                        <div className="orderItemMeta">
                          <Link to={`/productdetails/${item._id}`}>
                            <h4>{item.name}</h4>
                          </Link>
                          <p>
                            Size {item.size}
                            {item.color ? ` · ${item.color}` : ""} · Qty{" "}
                            {item.quantity}
                            {item.cancelledQuantity > 0 && (
                              <span className="cancelledQtyTag">
                                {" "}
                                · {item.cancelledQuantity} cancelled
                              </span>
                            )}
                          </p>
                        </div>
                        <span className="orderItemPrice">
                          {money((item.price || 0) * (item.quantity || 1))}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Timeline (hidden for unconfirmed Razorpay payments) */}
                {!isPendingOnline ? (
                  <div className="orderTimelineWrap">
                    <OrderTimeline
                      status={order.status}
                      cancelledAt={order.cancelledAt}
                      returnRequestedAt={order.returnRequestedAt}
                    />
                  </div>
                ) : (
                  <div className="orderTimelineWrap">
                    <div className="orderStatusNote return">
                      <LuClock />
                      <div>
                        <strong>
                          {order.status === "PAYMENT_EXPIRED"
                            ? "Payment Expired"
                            : "Payment Pending · Order Not Confirmed"}
                        </strong>
                        <span>
                          {order.status === "PAYMENT_EXPIRED"
                            ? "Your reserved pieces were released. Please place a new order."
                            : "Complete payment to confirm your order and begin fulfillment."}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Expandable Details */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="orderDetailsDrawer"
                    >
                      <div className="orderDetailsGrid">
                        <div>
                          <h5>
                            <LuMapPin /> Delivery Address
                          </h5>
                          <p>
                            <strong>
                              {order.address?.firstName}{" "}
                              {order.address?.lastName}
                            </strong>
                            <br />
                            {order.address?.street}
                            <br />
                            {order.address?.city}, {order.address?.state}{" "}
                            &ndash; {order.address?.pinCode}
                            <br />
                            {order.address?.country || "India"} · +91{" "}
                            {order.address?.phone}
                          </p>
                        </div>

                        <div>
                          <h5>
                            <LuCreditCard /> Payment &amp; Breakdown
                          </h5>
                          <div className="breakdownList">
                            <p>
                              <span>Payment Method</span>
                              <b>{order.paymentMethod}</b>
                            </p>
                            <p>
                              <span>Items Subtotal</span>
                              <b>{money(itemsSubtotal)}</b>
                            </p>
                            <p>
                              <span>Shipping</span>
                              <b>{shippingFee ? money(shippingFee) : "Free"}</b>
                            </p>
                            {order.refundedAmount > 0 && (
                              <p>
                                <span>Refunded</span>
                                <b>{money(order.refundedAmount)}</b>
                              </p>
                            )}
                            <p className="breakdownTotal">
                              <span>Total Paid / Due</span>
                              <strong>{money(order.amount)}</strong>
                            </p>
                          </div>
                        </div>
                      </div>

                      {order.refunds?.length > 0 && (
                        <div className="refundHistoryBox">
                          <h5>Refunds &amp; Timeline</h5>
                          {order.refunds.map((rf, rIdx) => (
                            <div key={rf._id || rIdx} className="refundCardRow">
                              <div className="refundCardTop">
                                <div>
                                  <strong>
                                    {money(rf.amount)} ·{" "}
                                    {rf.type === "full" ? "Full" : "Partial"}{" "}
                                    Refund ({rf.method})
                                  </strong>
                                  <span>
                                    {rf.source} ·{" "}
                                    {new Date(rf.initiatedAt).toLocaleString(
                                      "en-IN",
                                      {
                                        day: "numeric",
                                        month: "short",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      },
                                    )}
                                  </span>
                                </div>
                                <span
                                  className={`statusBadge ${
                                    rf.status === "processed"
                                      ? "delivered"
                                      : rf.status === "failed"
                                        ? "cancelled"
                                        : "placed"
                                  }`}
                                >
                                  {rf.status}
                                </span>
                              </div>
                              {rf.refundId && (
                                <p className="refundTx">
                                  Transaction ID: <code>{rf.refundId}</code>
                                </p>
                              )}
                              {rf.reason && <p>Reason: {rf.reason}</p>}
                              {rf.failureReason && (
                                <p className="refundErr">
                                  Note: {rf.failureReason}
                                </p>
                              )}
                              <RefundTimeline refund={rf} />
                            </div>
                          ))}
                        </div>
                      )}

                      {order.returns?.length > 0 && (
                        <div className="refundHistoryBox">
                          <h5>Return Requests &amp; Tracking</h5>
                          {order.returns.map((ret) => (
                            <div key={ret._id} className="refundCardRow">
                              <div className="refundCardTop">
                                <div>
                                  <strong>
                                    Return ·{" "}
                                    {(ret.items || [])
                                      .map(
                                        (it) =>
                                          `${it.name} (${it.size}) ×${it.quantity}`,
                                      )
                                      .join(", ")}
                                  </strong>
                                  <span>
                                    {ret.reason}
                                    {ret.refundAmount > 0
                                      ? ` · Est. refund ${money(ret.refundAmount)}`
                                      : ""}
                                  </span>
                                </div>
                                <span
                                  className={`statusBadge ${
                                    ret.status === "Completed"
                                      ? "delivered"
                                      : ret.status === "Rejected"
                                        ? "cancelled"
                                        : "placed"
                                  }`}
                                >
                                  {ret.status}
                                </span>
                              </div>
                              {ret.comments && <p>Note: {ret.comments}</p>}
                              {ret.rejectionReason && (
                                <p className="refundErr">
                                  Rejected: {ret.rejectionReason}
                                </p>
                              )}
                              {ret.images?.length > 0 && (
                                <div className="evidenceThumbs">
                                  {ret.images.map((url) => (
                                    <img
                                      key={url}
                                      src={url}
                                      alt="Return photo"
                                      className="evidenceStatic"
                                    />
                                  ))}
                                </div>
                              )}
                              <AfterSalesTimeline
                                steps={RETURN_STEPS}
                                status={ret.status}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {order.exchanges?.length > 0 && (
                        <div className="refundHistoryBox">
                          <h5>Exchange Requests &amp; Tracking</h5>
                          {order.exchanges.map((ex) => (
                            <div key={ex._id} className="refundCardRow">
                              <div className="refundCardTop">
                                <div>
                                  <strong>
                                    {ex.originalItem?.name} (
                                    {ex.originalItem?.size}) →{" "}
                                    {ex.replacementItem?.name} (
                                    {ex.replacementItem?.size})
                                  </strong>
                                  <span>
                                    {ex.reason}
                                    {ex.priceDifference !== 0
                                      ? ` · Price diff: ${ex.priceDifference > 0 ? "+" : "-"}${money(Math.abs(ex.priceDifference))}`
                                      : " · Even exchange"}
                                  </span>
                                </div>
                                <span
                                  className={`statusBadge ${
                                    ex.status === "Delivered"
                                      ? "delivered"
                                      : ["Rejected", "Cancelled"].includes(
                                            ex.status,
                                          )
                                        ? "cancelled"
                                        : "transit"
                                  }`}
                                >
                                  {ex.status}
                                </span>
                              </div>
                              {ex.replacementOrderId && (
                                <p className="refundTx">
                                  Replacement Order:{" "}
                                  <code>
                                    #{ex.replacementOrderId.slice(-8).toUpperCase()}
                                  </code>
                                </p>
                              )}
                              {ex.status === "Requested" && (
                                <button
                                  type="button"
                                  className="vDangerBtn sm"
                                  style={{ marginTop: 8 }}
                                  onClick={async () => {
                                    try {
                                      const res =
                                        await afterSalesService.cancelExchange(
                                          order._id,
                                          ex._id,
                                        );
                                      setOrders((prev) =>
                                        prev.map((o) =>
                                          o._id === res.order._id
                                            ? res.order
                                            : o,
                                        ),
                                      );
                                      toast.success("Exchange cancelled");
                                    } catch (err) {
                                      toast.error(
                                        err.response?.data?.message ||
                                          "Could not cancel exchange",
                                      );
                                    }
                                  }}
                                >
                                  Cancel Exchange
                                </button>
                              )}
                              <AfterSalesTimeline
                                steps={EXCHANGE_STEPS}
                                status={ex.status}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {order.cancellations?.length > 0 && (
                        <div className="cancelHistoryBox">
                          <h5>Cancellation History</h5>
                          {order.cancellations.map((entry, cIdx) => (
                            <div key={entry._id || cIdx} className="cancelHistoryRow">
                              <div>
                                <strong>
                                  {entry.type === "full"
                                    ? "Full Cancellation"
                                    : "Partial Cancellation"}
                                </strong>
                                <span>
                                  {new Date(entry.cancelledAt).toLocaleString(
                                    "en-IN",
                                    {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    },
                                  )}
                                </span>
                              </div>
                              <p>Reason: {entry.reason}</p>
                              <p>
                                Items:{" "}
                                {(entry.items || [])
                                  .map(
                                    (it) =>
                                      `${it.name} (${it.size}) ×${it.quantity}`,
                                  )
                                  .join(", ")}
                              </p>
                              {entry.refundAmount > 0 && (
                                <p className="refundLine">
                                  Refund: {money(entry.refundAmount)} ·{" "}
                                  <span>{entry.refundStatus}</span>
                                  {entry.refundId ? ` (${entry.refundId})` : ""}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Actions Footer */}
                <div className="orderCardFoot">
                  <button
                    type="button"
                    className="vTextBtn"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : order._id)
                    }
                  >
                    {isExpanded ? <LuChevronUp /> : <LuChevronDown />}
                    {isExpanded ? "Hide Details" : "Order Details"}
                  </button>

                  <div className="orderActionBtns">
                    {!isPendingOnline && (
                      <>
                        <button
                          type="button"
                          className="vOutlineBtn sm"
                          disabled={downloadingId === order._id}
                          onClick={() => handleDownloadInvoice(order)}
                        >
                          <LuFileText />{" "}
                          {downloadingId === order._id ? "Generating..." : "Download Invoice"}
                        </button>

                        <button
                          type="button"
                          className="vOutlineBtn sm"
                          disabled={trackingId === order._id}
                          onClick={() => handleTrackOrder(order._id)}
                        >
                          <LuRefreshCw
                            className={trackingId === order._id ? "spinIcon" : ""}
                          />{" "}
                          Track Order
                        </button>
                      </>
                    )}

                    {isAwaitingPayment && (
                      <>
                        <button
                          type="button"
                          className="vSaveAddrBtn"
                          style={{ padding: "7px 14px", fontSize: 11 }}
                          disabled={trackingId === order._id}
                          onClick={() => handleRetryPayment(order)}
                        >
                          Retry Payment
                        </button>
                        <button
                          type="button"
                          className="vOutlineBtn sm"
                          disabled={trackingId === order._id}
                          onClick={() => handleCheckPayment(order._id)}
                        >
                          <LuRefreshCw
                            className={trackingId === order._id ? "spinIcon" : ""}
                          />{" "}
                          Check Payment Status
                        </button>
                      </>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        className="vDangerBtn sm"
                        onClick={() => openCancelModal(order)}
                      >
                        <LuX /> {isAwaitingPayment ? "Cancel Payment" : "Cancel Order"}
                      </button>
                    )}

                    {canReturn && (
                      <button
                        type="button"
                        className="vOutlineBtn sm"
                        onClick={() =>
                          setAfterSalesModal({ type: "return", order })
                        }
                      >
                        <LuRotateCcw /> Return Product
                      </button>
                    )}

                    {canExchange && (
                      <button
                        type="button"
                        className="vOutlineBtn sm"
                        onClick={() =>
                          setAfterSalesModal({ type: "exchange", order })
                        }
                      >
                        <LuRefreshCw /> Exchange Product
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      )}

      {afterSalesModal && (
        <AfterSalesModal
          type={afterSalesModal.type}
          order={afterSalesModal.order}
          products={products}
          onClose={() => setAfterSalesModal(null)}
          onUpdated={(updated) =>
            setOrders((prev) =>
              prev.map((o) => (o._id === updated._id ? updated : o)),
            )
          }
        />
      )}

      {/* Cancel / Return Modal */}
      {actionModal && (
        <Panel
          label={
            actionModal.type === "cancel" ? "Cancel Order" : "Request Return"
          }
          close={() => !actionBusy && setActionModal(null)}
        >
          <div className="orderActionModal">
            <p className="vEyebrow">
              Order #{actionModal.order._id?.slice(-8).toUpperCase()}
            </p>
            <h3>
              {actionModal.type === "cancel"
                ? "Cancel Order"
                : "Request a return"}
            </h3>

            {actionModal.type === "cancel" ? (
              <>
                {(() => {
                  const activeItems = (actionModal.order.items || []).filter(
                    (it) =>
                      Number(it.quantity || 0) -
                        Number(it.cancelledQuantity || 0) >
                      0,
                  );
                  const totalActiveQty = activeItems.reduce(
                    (sum, it) =>
                      sum +
                      (Number(it.quantity || 0) -
                        Number(it.cancelledQuantity || 0)),
                    0,
                  );
                  const canPartial = totalActiveQty > 1;
                  const estPartialRefund = activeItems.reduce((sum, it) => {
                    const q = Number(cancelQtys[`${it._id}::${it.size}`] || 0);
                    return sum + q * Number(it.price || 0);
                  }, 0);
                  const remainingRefundable = Math.max(
                    0,
                    Number(actionModal.order.amount || 0) -
                      Number(actionModal.order.refundedAmount || 0),
                  );
                  const estRefund = actionModal.order.payment
                    ? cancelMode === "full"
                      ? remainingRefundable
                      : Math.min(remainingRefundable, estPartialRefund)
                    : 0;

                  return (
                    <>
                      {canPartial && (
                        <div className="vLabelChips" style={{ marginBottom: 14 }}>
                          <button
                            type="button"
                            className={cancelMode === "full" ? "active" : ""}
                            onClick={() => setCancelMode("full")}
                          >
                            Cancel Entire Order
                          </button>
                          <button
                            type="button"
                            className={cancelMode === "partial" ? "active" : ""}
                            onClick={() => setCancelMode("partial")}
                          >
                            Cancel Selected Items
                          </button>
                        </div>
                      )}

                      {cancelMode === "partial" && (
                        <div className="partialCancelList">
                          {activeItems.map((it) => {
                            const k = `${it._id}::${it.size}`;
                            const maxQ =
                              Number(it.quantity || 0) -
                              Number(it.cancelledQuantity || 0);
                            const currQ = Number(cancelQtys[k] || 0);
                            return (
                              <div key={k} className="partialCancelRow">
                                <div>
                                  <strong>{it.name}</strong>
                                  <span>
                                    Size {it.size} · {money(it.price)} · Max{" "}
                                    {maxQ}
                                  </span>
                                </div>
                                <div className="qty">
                                  <button
                                    type="button"
                                    disabled={currQ <= 0}
                                    onClick={() =>
                                      setCancelQtys((prev) => ({
                                        ...prev,
                                        [k]: Math.max(0, currQ - 1),
                                      }))
                                    }
                                  >
                                    −
                                  </button>
                                  <span>{currQ}</span>
                                  <button
                                    type="button"
                                    disabled={currQ >= maxQ}
                                    onClick={() =>
                                      setCancelQtys((prev) => ({
                                        ...prev,
                                        [k]: Math.min(maxQ, currQ + 1),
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
                      )}

                      <div className="cancelReasonWrap">
                        <label>Reason for cancellation</label>
                        <div className="cancelReasonChips">
                          {CANCEL_REASONS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              className={selectedReason === r ? "active" : ""}
                              onClick={() => setSelectedReason(r)}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={actionReason}
                        onChange={(e) => setActionReason(e.target.value)}
                        placeholder="Additional details (optional)..."
                      />

                      <p className="refundPreview">
                        {actionModal.order.payment
                          ? `Eligible refund: ${money(estRefund)} will be initiated to your Razorpay payment method.`
                          : "Unpaid order: no refund is required. Inventory will be restored automatically."}
                      </p>
                    </>
                  );
                })()}
              </>
            ) : (
              <>
                <p>
                  Our concierge team will arrange a pickup for your delivered
                  piece.
                </p>
                <textarea
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Tell us the reason for return (size fit, damaged, etc.)..."
                />
              </>
            )}

            <div className="modalBtns">
              <button
                type="button"
                className="vOutlineBtn"
                disabled={actionBusy}
                onClick={() => setActionModal(null)}
              >
                Keep Order
              </button>
              <button
                type="button"
                className="cta"
                disabled={actionBusy}
                onClick={handleConfirmAction}
              >
                {actionBusy
                  ? "Submitting..."
                  : actionModal.type === "cancel"
                    ? "Confirm Cancellation"
                    : "Submit Return Request"}
              </button>
            </div>
          </div>
        </Panel>
      )}
    </main>
  );
}
