import { useCallback, useContext, useEffect, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import axios from "axios";
import { authDataContext } from "../../context/AuthContext";
import toast from "react-hot-toast";
import { LuRefreshCw, LuArrowLeftRight, LuRotateCcw } from "react-icons/lu";

const RETURN_STATUSES = [
  "Requested",
  "Approved",
  "Pickup Scheduled",
  "Picked Up",
  "Received",
  "Quality Check",
  "Completed",
  "Rejected",
];

const EXCHANGE_STATUSES = [
  "Requested",
  "Approved",
  "Pickup Scheduled",
  "Received",
  "Quality Check",
  "Replacement Shipped",
  "Delivered",
  "Rejected",
  "Cancelled",
];

const BADGE = {
  Completed: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  Delivered: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  Rejected: "text-red-400 bg-red-500/10 border-red-500/30",
  Cancelled: "text-red-400 bg-red-500/10 border-red-500/30",
  Requested: "text-blue-400 bg-blue-500/10 border-blue-500/30",
  "Replacement Shipped": "text-cyan-300 bg-cyan-500/10 border-cyan-500/30",
};

export default function AfterSales() {
  const { serverurl } = useContext(authDataContext);
  const [orders, setOrders] = useState([]);
  const [policy, setPolicy] = useState({
    returnWindowDays: 7,
    exchangeWindowDays: 14,
  });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("all");
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [drafts, setDrafts] = useState({});

  const authHeaders = useCallback(
    () => ({
      withCredentials: true,
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    }),
    [],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${serverurl}/api/aftersales/admin`, authHeaders());
      setOrders(res.data?.orders || []);
      if (res.data?.policy) setPolicy(res.data.policy);
    } catch {
      toast.error("Failed to load returns and exchanges");
    } finally {
      setLoading(false);
    }
  }, [serverurl, authHeaders]);

  useEffect(() => {
    load();
  }, [load]);

  const savePolicy = async () => {
    setSavingPolicy(true);
    try {
      const res = await axios.put(
        `${serverurl}/api/aftersales/admin/policy`,
        {
          returnWindowDays: Number(policy.returnWindowDays),
          exchangeWindowDays: Number(policy.exchangeWindowDays),
        },
        authHeaders(),
      );
      setPolicy(res.data.policy);
      toast.success("Return & exchange window saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save policy");
    } finally {
      setSavingPolicy(false);
    }
  };

  const updateReturn = async (orderId, returnId, fallbackStatus) => {
    const d = drafts[returnId] || {};
    setBusyKey(returnId);
    try {
      const res = await axios.post(
        `${serverurl}/api/aftersales/admin/${orderId}/return/${returnId}/status`,
        {
          status: d.status || fallbackStatus,
          condition: d.condition || "good",
          note: d.note || "",
        },
        authHeaders(),
      );
      setOrders((prev) =>
        prev.map((o) => (o._id === res.data.order._id ? res.data.order : o)),
      );
      toast.success(res.data.message || "Return updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setBusyKey("");
    }
  };

  const updateExchange = async (orderId, exchangeId, fallbackStatus) => {
    const d = drafts[exchangeId] || {};
    setBusyKey(exchangeId);
    try {
      const res = await axios.post(
        `${serverurl}/api/aftersales/admin/${orderId}/exchange/${exchangeId}/status`,
        {
          status: d.status || fallbackStatus,
          condition: d.condition || "good",
          note: d.note || "",
        },
        authHeaders(),
      );
      setOrders((prev) =>
        prev.map((o) => (o._id === res.data.order._id ? res.data.order : o)),
      );
      toast.success(res.data.message || "Exchange updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setBusyKey("");
    }
  };

  const filtered = orders.filter((o) => {
    if (tab === "returns") return (o.returns || []).length > 0;
    if (tab === "exchanges") return (o.exchanges || []).length > 0;
    return true;
  });

  return (
    <AdminLayout className="max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Returns &amp;{" "}
            <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
              Exchanges
            </span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Configure return/exchange windows, inspect items, restock approved
            goods, and trigger refunds or replacement orders.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white rounded-xl text-xs sm:text-sm font-semibold border border-slate-700/80 cursor-pointer self-start sm:self-auto"
        >
          <LuRefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Policy Controls */}
      <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-end gap-4">
        <label className="text-xs text-slate-300 font-semibold flex flex-col gap-1.5">
          Return Window (days after delivery)
          <input
            type="number"
            min="0"
            max="90"
            value={policy.returnWindowDays}
            onChange={(e) =>
              setPolicy((p) => ({ ...p, returnWindowDays: e.target.value }))
            }
            className="w-40 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="text-xs text-slate-300 font-semibold flex flex-col gap-1.5">
          Exchange Window (days after delivery)
          <input
            type="number"
            min="0"
            max="90"
            value={policy.exchangeWindowDays}
            onChange={(e) =>
              setPolicy((p) => ({ ...p, exchangeWindowDays: e.target.value }))
            }
            className="w-40 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
          />
        </label>
        <button
          type="button"
          disabled={savingPolicy}
          onClick={savePolicy}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-blue-600/30 cursor-pointer disabled:opacity-50"
        >
          {savingPolicy ? "Saving..." : "Save Policy"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {[
          { key: "all", label: "All Requests" },
          { key: "returns", label: "Returns" },
          { key: "exchanges", label: "Exchanges" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === t.key
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                : "bg-slate-800/80 text-slate-400 hover:text-white border border-slate-700/80"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="h-32 bg-slate-800/40 border border-slate-700/40 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl">
          <LuArrowLeftRight className="w-10 h-10 text-slate-500 mx-auto mb-3" />
          <p className="text-slate-200 font-semibold">
            No return or exchange requests yet
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((order) => (
            <div
              key={order._id}
              className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <p className="text-sm font-bold text-white">
                    Order #{order._id?.slice(-8).toUpperCase()} ·{" "}
                    <span className="font-normal text-slate-300">
                      {order.address?.firstName} {order.address?.lastName}
                    </span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {order.paymentMethod} · Order Status: {order.status} · ₹
                    {Number(order.amount || 0).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              {(tab === "all" || tab === "returns") &&
                (order.returns || []).map((ret) => {
                  const d = drafts[ret._id] || {};
                  const closed = ["Completed", "Rejected"].includes(ret.status);
                  return (
                    <div
                      key={ret._id}
                      className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <div className="text-xs space-y-1">
                          <p className="text-white font-semibold flex items-center gap-1.5">
                            <LuRotateCcw className="w-3.5 h-3.5 text-blue-400" />
                            Return:{" "}
                            {(ret.items || [])
                              .map((i) => `${i.name} (${i.size}) ×${i.quantity}`)
                              .join(", ")}
                          </p>
                          <p className="text-slate-400">
                            Reason: {ret.reason}
                            {ret.comments ? ` · ${ret.comments}` : ""}
                          </p>
                          {ret.restocked && (
                            <p className="text-emerald-400">
                              Inventory restocked
                            </p>
                          )}
                          {ret.condition === "damaged" && (
                            <p className="text-red-400">
                              Marked damaged (not auto-restocked)
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border self-start ${
                            BADGE[ret.status] ||
                            "text-slate-300 bg-slate-800 border-slate-700"
                          }`}
                        >
                          {ret.status}
                        </span>
                      </div>

                      {ret.images?.length > 0 && (
                        <div className="flex gap-2 flex-wrap">
                          {ret.images.map((url) => (
                            <a
                              key={url}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={url}
                                alt="Return evidence"
                                className="w-14 h-14 object-cover rounded-lg border border-slate-700"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      {!closed && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={d.status || ret.status}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [ret._id]: { ...d, status: e.target.value },
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          >
                            {RETURN_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <select
                            value={d.condition || ret.condition || "good"}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [ret._id]: { ...d, condition: e.target.value },
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="good">Condition: Good (Restock)</option>
                            <option value="damaged">
                              Condition: Damaged (No Restock)
                            </option>
                          </select>
                          <input
                            type="text"
                            placeholder="Inspection / rejection note..."
                            value={d.note || ""}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [ret._id]: { ...d, note: e.target.value },
                              }))
                            }
                            className="flex-1 min-w-[180px] bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={busyKey === ret._id}
                            onClick={() =>
                              updateReturn(order._id, ret._id, ret.status)
                            }
                            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Update
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

              {(tab === "all" || tab === "exchanges") &&
                (order.exchanges || []).map((ex) => {
                  const d = drafts[ex._id] || {};
                  const closed = ["Delivered", "Rejected", "Cancelled"].includes(
                    ex.status,
                  );
                  return (
                    <div
                      key={ex._id}
                      className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <div className="text-xs space-y-1">
                          <p className="text-white font-semibold flex items-center gap-1.5">
                            <LuArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
                            Exchange: {ex.originalItem?.name} (
                            {ex.originalItem?.size}) →{" "}
                            {ex.replacementItem?.name} (
                            {ex.replacementItem?.size}) ×
                            {ex.originalItem?.quantity}
                          </p>
                          <p className="text-slate-400">
                            Reason: {ex.reason} · Price diff: ₹
                            {Number(ex.priceDifference || 0).toLocaleString(
                              "en-IN",
                            )}
                            {ex.replacementReserved
                              ? " · Replacement reserved"
                              : ""}
                            {ex.originalRestocked
                              ? " · Original restocked"
                              : ""}
                          </p>
                          {ex.replacementOrderId && (
                            <p className="text-cyan-300">
                              Linked Replacement Order: #
                              {ex.replacementOrderId.slice(-8).toUpperCase()}
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border self-start ${
                            BADGE[ex.status] ||
                            "text-slate-300 bg-slate-800 border-slate-700"
                          }`}
                        >
                          {ex.status}
                        </span>
                      </div>

                      {!closed && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={d.status || ex.status}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [ex._id]: { ...d, status: e.target.value },
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          >
                            {EXCHANGE_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <select
                            value={d.condition || ex.condition || "good"}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [ex._id]: { ...d, condition: e.target.value },
                              }))
                            }
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="good">Original: Good (Restock)</option>
                            <option value="damaged">
                              Original: Damaged (No Restock)
                            </option>
                          </select>
                          <input
                            type="text"
                            placeholder="Note / rejection reason..."
                            value={d.note || ""}
                            onChange={(e) =>
                              setDrafts((p) => ({
                                ...p,
                                [ex._id]: { ...d, note: e.target.value },
                              }))
                            }
                            className="flex-1 min-w-[180px] bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={busyKey === ex._id}
                            onClick={() =>
                              updateExchange(order._id, ex._id, ex.status)
                            }
                            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Update
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
