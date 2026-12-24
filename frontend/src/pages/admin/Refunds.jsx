import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import axios from "axios";
import { authDataContext } from "../../context/AuthContext";
import toast from "react-hot-toast";
import {
  LuSearch,
  LuRefreshCw,
  LuRotateCcw,
  LuCircleCheck,
  LuCircleAlert,
  LuClock,
  LuShieldCheck,
} from "react-icons/lu";

const FILTER_TABS = [
  { key: "All", label: "All" },
  { key: "return_pending", label: "Return Inspection" },
  { key: "pending", label: "Pending Refunds" },
  { key: "processed", label: "Completed" },
  { key: "failed", label: "Failed" },
];

const REFUND_BADGE = {
  processed: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  partial: "text-cyan-300 bg-cyan-500/10 border-cyan-500/30",
  pending: "text-blue-400 bg-blue-500/10 border-blue-500/30",
  failed: "text-red-400 bg-red-500/10 border-red-500/30",
  none: "text-slate-400 bg-slate-800/80 border-slate-700/80",
};

export default function Refunds() {
  const { serverurl } = useContext(authDataContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [codRefs, setCodRefs] = useState({});
  const [inspectAmounts, setInspectAmounts] = useState({});

  const authHeaders = useCallback(
    () => ({
      withCredentials: true,
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    }),
    [],
  );

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${serverurl}/api/order/admin/refunds`, {
        ...authHeaders(),
        params: {
          ...(filter !== "All" ? { status: filter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });
      setOrders(res.data?.orders || []);
    } catch {
      toast.error("Failed to load refund records");
    } finally {
      setLoading(false);
    }
  }, [serverurl, filter, search, authHeaders]);

  useEffect(() => {
    loadRefunds();
  }, [loadRefunds]);

  const replaceOrder = (updated) => {
    if (!updated?._id) return;
    setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
  };

  const handleInspect = async (orderId, approve) => {
    setBusyKey(`inspect-${orderId}`);
    try {
      const customAmt = inspectAmounts[orderId];
      const res = await axios.post(
        `${serverurl}/api/order/${orderId}/return/inspect`,
        {
          approve,
          ...(approve && customAmt ? { refundAmount: Number(customAmt) } : {}),
        },
        authHeaders(),
      );
      replaceOrder(res.data?.order);
      toast.success(res.data?.message || "Return updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Return action failed");
    } finally {
      setBusyKey("");
    }
  };

  const handleConfirmCod = async (orderId, refundId) => {
    const payoutReference = (codRefs[refundId] || "").trim();
    if (!payoutReference) {
      toast.error("Enter payout / UTR reference ID first");
      return;
    }
    setBusyKey(`cod-${refundId}`);
    try {
      const res = await axios.post(
        `${serverurl}/api/order/${orderId}/refund/${refundId}/confirm`,
        { payoutReference },
        authHeaders(),
      );
      replaceOrder(res.data?.order);
      toast.success("COD refund confirmed");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not confirm COD refund");
    } finally {
      setBusyKey("");
    }
  };

  const handleRetry = async (orderId, refundId) => {
    setBusyKey(`retry-${refundId}`);
    try {
      const res = await axios.post(
        `${serverurl}/api/order/${orderId}/refund/${refundId}/retry`,
        {},
        authHeaders(),
      );
      replaceOrder(res.data?.order);
      toast.success("Refund retry initiated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Retry failed");
    } finally {
      setBusyKey("");
    }
  };

  const handleReconcile = async (orderId, refundId) => {
    setBusyKey(`rec-${refundId}`);
    try {
      const res = await axios.post(
        `${serverurl}/api/order/${orderId}/refund/${refundId}/reconcile`,
        {},
        authHeaders(),
      );
      replaceOrder(res.data?.order);
      toast.success(res.data?.message || "Reconciled");
    } catch (err) {
      toast.error(err.response?.data?.message || "Reconciliation failed");
    } finally {
      setBusyKey("");
    }
  };

  const stats = useMemo(() => {
    let totalConfirmed = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let inspectionCount = 0;

    for (const o of orders) {
      totalConfirmed += Number(o.refundedAmount || 0);
      if (o.returnInspectionStatus === "pending") inspectionCount += 1;
      for (const r of o.refunds || []) {
        if (r.status === "pending") pendingCount += 1;
        if (r.status === "failed") failedCount += 1;
      }
    }
    return { totalConfirmed, pendingCount, failedCount, inspectionCount };
  }, [orders]);

  return (
    <AdminLayout className="max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Refund{" "}
            <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
              Management
            </span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Inspect returns, confirm COD payouts, retry failed Razorpay refunds,
            and reconcile gateway status.
          </p>
        </div>
        <button
          type="button"
          onClick={loadRefunds}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white rounded-xl text-xs sm:text-sm font-semibold transition-all border border-slate-700/80 cursor-pointer self-start sm:self-auto shadow-sm"
        >
          <LuRefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 shadow-lg shadow-black/20 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">Confirmed Refunded</p>
            <p className="text-2xl font-bold text-white mt-1">
              ₹{stats.totalConfirmed.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <LuCircleCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 shadow-lg shadow-black/20 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">Pending Refunds</p>
            <p className="text-2xl font-bold text-white mt-1">
              {stats.pendingCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <LuClock className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 shadow-lg shadow-black/20 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">Failed Refunds</p>
            <p className="text-2xl font-bold text-white mt-1">
              {stats.failedCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
            <LuCircleAlert className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 shadow-lg shadow-black/20 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">Return Inspections</p>
            <p className="text-2xl font-bold text-white mt-1">
              {stats.inspectionCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
            <LuShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row gap-4 mb-6">
        <div className="relative flex-1 min-w-0">
          <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by order ID, customer name, or Razorpay refund ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-800/80 border border-slate-700/80 text-slate-200 pl-11 pr-4 py-2.5 rounded-xl text-sm focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                filter === t.key
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                  : "bg-slate-800/80 text-slate-400 hover:text-white border border-slate-700/80"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Refund List */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-32 bg-slate-800/40 border border-slate-700/40 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl">
          <LuRotateCcw className="w-10 h-10 text-slate-500 mx-auto mb-3" />
          <p className="text-slate-200 font-semibold">No refund records found</p>
          <p className="text-slate-500 text-sm mt-1">
            Refunds and return inspections will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <p className="text-sm font-bold text-white">
                    Order #{order._id?.slice(-8).toUpperCase()} ·{" "}
                    <span className="text-slate-300 font-normal">
                      {order.address?.firstName} {order.address?.lastName}
                    </span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {order.paymentMethod} · Order Status: {order.status} · Order
                    Amount: ₹{Number(order.amount || 0).toLocaleString("en-IN")}{" "}
                    · Confirmed Refunded: ₹
                    {Number(order.refundedAmount || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold border capitalize ${
                    REFUND_BADGE[order.refundStatus || "none"]
                  }`}
                >
                  Refund: {order.refundStatus || "none"}
                </span>
              </div>

              {/* Pending Return Inspection */}
              {order.status === "Return Requested" && (
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="text-xs space-y-1">
                    <p className="text-blue-300 font-semibold flex items-center gap-1.5">
                      <LuShieldCheck className="w-4 h-4" /> Return Inspection
                      Pending
                    </p>
                    <p className="text-slate-300">
                      Customer reason: {order.returnReason || "Not specified"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max={order.amount}
                      placeholder={`Amount (max ₹${order.amount})`}
                      value={inspectAmounts[order._id] ?? ""}
                      onChange={(e) =>
                        setInspectAmounts((prev) => ({
                          ...prev,
                          [order._id]: e.target.value,
                        }))
                      }
                      className="w-44 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={busyKey === `inspect-${order._id}`}
                      onClick={() => handleInspect(order._id, true)}
                      className="px-3.5 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Approve &amp; Refund
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `inspect-${order._id}`}
                      onClick={() => handleInspect(order._id, false)}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Refund Entries */}
              {(order.refunds || []).length > 0 && (
                <div className="space-y-2.5">
                  {order.refunds.map((rf) => (
                    <div
                      key={rf._id}
                      className="bg-slate-950/60 border border-slate-800/90 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="text-xs space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-white font-semibold">
                            ₹{Number(rf.amount || 0).toLocaleString("en-IN")} (
                            {rf.type} · {rf.method})
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${
                              REFUND_BADGE[rf.status]
                            }`}
                          >
                            {rf.status === "processed" ? (
                              <LuCircleCheck className="w-3 h-3" />
                            ) : rf.status === "failed" ? (
                              <LuCircleAlert className="w-3 h-3" />
                            ) : (
                              <LuClock className="w-3 h-3" />
                            )}
                            {rf.status}
                          </span>
                          <span className="text-slate-400 capitalize">
                            via {rf.source}
                          </span>
                        </div>
                        {rf.refundId && (
                          <p className="text-slate-400">
                            Ref / Tx ID:{" "}
                            <code className="text-slate-200">
                              {rf.refundId}
                            </code>
                          </p>
                        )}
                        {rf.reason && (
                          <p className="text-slate-400">Reason: {rf.reason}</p>
                        )}
                        {rf.failureReason && (
                          <p className="text-red-400">
                            Failure: {rf.failureReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {rf.method === "COD" && rf.status === "pending" && (
                          <>
                            <input
                              type="text"
                              placeholder="UTR / Payout Ref ID"
                              value={codRefs[rf._id] || ""}
                              onChange={(e) =>
                                setCodRefs((prev) => ({
                                  ...prev,
                                  [rf._id]: e.target.value,
                                }))
                              }
                              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white w-44"
                            />
                            <button
                              type="button"
                              disabled={busyKey === `cod-${rf._id}`}
                              onClick={() => handleConfirmCod(order._id, rf._id)}
                              className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Confirm Payout
                            </button>
                          </>
                        )}

                        {rf.method === "Razorpay" &&
                          rf.status === "pending" &&
                          rf.refundId && (
                            <button
                              type="button"
                              disabled={busyKey === `rec-${rf._id}`}
                              onClick={() =>
                                handleReconcile(order._id, rf._id)
                              }
                              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Reconcile Status
                            </button>
                          )}

                        {rf.method === "Razorpay" && rf.status === "failed" && (
                          <button
                            type="button"
                            disabled={busyKey === `retry-${rf._id}`}
                            onClick={() => handleRetry(order._id, rf._id)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Retry Refund
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
