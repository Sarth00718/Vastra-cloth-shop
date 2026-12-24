import { useCallback, useState, useEffect, useContext, useMemo } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import axios from 'axios';
import { authDataContext } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { LuSearch, LuDownload, LuRefreshCw, LuPackage, LuPhone, LuCircleCheck, LuClock, LuPackageSearch, LuChevronLeft, LuChevronRight } from 'react-icons/lu';

const STATUS_OPTIONS = [
  'All',
  'AWAITING_PAYMENT',
  'Order Placed',
  'Packing',
  'Partially Cancelled',
  'Shipped',
  'Out for delivery',
  'Delivered',
  'Cancelled',
  'PAYMENT_EXPIRED',
  'Return Requested',
  'Return Approved',
  'Returned',
];

const STATUS_COLORS = {
  'AWAITING_PAYMENT': 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  'Order Placed': 'text-blue-400 bg-blue-500/10 border-blue-500/30',
  'Packing': 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  'Partially Cancelled': 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  'Shipped': 'text-purple-400 bg-purple-500/10 border-purple-500/30',
  'Out for delivery': 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
  'Delivered': 'text-green-400 bg-green-500/10 border-green-500/30',
  'Cancelled': 'text-red-400 bg-red-500/10 border-red-500/30',
  'PAYMENT_EXPIRED': 'text-slate-400 bg-slate-500/10 border-slate-500/30',
  'Return Requested': 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  'Return Approved': 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  'Returned': 'text-slate-300 bg-slate-500/10 border-slate-500/30',
};

function exportCSV(orders) {
  const headers = ['Order ID', 'Customer', 'Amount', 'Payment Method', 'Payment Status', 'Refunded', 'Refund Status', 'Status', 'Date'];
  const rows = orders.map(o => [
    o._id,
    `${o.address?.firstName || ''} ${o.address?.lastName || ''}`.trim(),
    o.amount,
    o.paymentMethod,
    o.payment ? 'Paid' : 'Pending',
    o.refundedAmount || 0,
    o.refundStatus || 'none',
    o.status,
    new Date(o.date).toLocaleDateString(),
  ]);
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `orders_${Date.now()}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [codConfirmOrder, setCodConfirmOrder] = useState(null);
  const [invoiceBusyId, setInvoiceBusyId] = useState(null);
  const { serverurl } = useContext(authDataContext);
  const PER_PAGE = 10;

  const fetchAllOrders = useCallback(async () => {
    setLoading(true);
    try {
      const result = await axios.post(`${serverurl}/api/order/allorder?limit=500`, {}, {
        withCredentials: true,
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = result.data.orders || result.data;
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to fetch orders.');
    } finally {
      setLoading(false);
    }
  },[serverurl]);

  const statusHandler = async (order, status, cashCollected = false) => {
    const isUncollectedCod =
      order.paymentMethod === 'COD' &&
      !order.payment &&
      order.paymentStatus !== 'PAID';

    if (status === 'Delivered' && isUncollectedCod && !cashCollected) {
      setCodConfirmOrder(order);
      return;
    }

    try {
      const res = await axios.post(
        `${serverurl}/api/order/updatestatus`,
        { orderId: order._id, status, ...(cashCollected ? { cashCollected: true } : {}) },
        {
          withCredentials: true,
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        },
      );
      const updated = res.data?.order;
      toast.success(
        cashCollected ? 'Cash collection confirmed & delivered!' : 'Order status updated!',
      );
      setOrders(prev =>
        prev.map(o =>
          o._id === order._id ? updated || { ...o, status } : o,
        ),
      );
      setCodConfirmOrder(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update order status.');
    }
  };

  const downloadAdminInvoice = async (order) => {
    if (invoiceBusyId === order._id) return;
    setInvoiceBusyId(order._id);
    try {
      const res = await axios.get(`${serverurl}/api/order/admin/${order._id}/invoice`, {
        withCredentials: true,
        responseType: 'blob',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VASTRA-${order.invoiceNumber || `Invoice-${order._id?.slice(-8)}`}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Invoice PDF downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to download invoice PDF');
    } finally {
      setInvoiceBusyId(null);
    }
  };

  useEffect(() => { fetchAllOrders(); }, [fetchAllOrders]);

  const filteredOrders = useMemo(() => {
    let result = orders;
    if (statusFilter !== 'All') result = result.filter(o => o.status === statusFilter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(o =>
        o._id?.toLowerCase().includes(q) ||
        `${o.address?.firstName} ${o.address?.lastName}`.toLowerCase().includes(q) ||
        o.address?.phone?.includes(q)
      );
    }
    return result;
  }, [orders, statusFilter, searchQuery]);

  const paginatedOrders = filteredOrders.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalPages = Math.ceil(filteredOrders.length / PER_PAGE);

  return (
    <AdminLayout className="max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Orders <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">Management</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Track customer orders, update delivery statuses, and export fulfillment records ({filteredOrders.length} total).
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchAllOrders}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white rounded-xl text-xs sm:text-sm font-semibold transition-all border border-slate-700/80 cursor-pointer shadow-sm"
          >
            <LuRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => exportCSV(filteredOrders)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md shadow-blue-600/30"
          >
            <LuDownload className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 mb-6">
        {/* Search */}
        <div className="relative w-full max-w-xl">
          <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by customer name, order ID, phone..."
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
            className="w-full bg-slate-800/80 border border-slate-700/80 text-slate-200 pl-11 pr-4 py-2.5 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 placeholder-slate-500 transition-all"
          />
        </div>

        {/* Status tabs */}
        <div className="flex gap-2 flex-wrap items-center">
          {STATUS_OPTIONS.map(s => (
            <button
              key={s}
              type="button"
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === s
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white border border-slate-700/80'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Orders list */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-slate-800/40 border border-slate-700/40 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : paginatedOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 bg-slate-900/40 border border-slate-800/60 rounded-2xl p-8">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <LuPackageSearch className="w-8 h-8 stroke-[1.75]" />
          </div>
          <p className="text-slate-200 font-semibold text-base">No orders found</p>
          <p className="text-slate-500 text-sm">Try adjusting your filters or search keywords</p>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {paginatedOrders.map((order, index) => (
              <motion.div
                key={order._id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
                className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 flex flex-col lg:grid lg:grid-cols-[44px_minmax(0,1fr)_195px_185px] lg:items-start gap-5 hover:border-slate-700/80 transition-all shadow-lg shadow-black/20"
              >
                {/* Icon */}
                <div className="w-10 h-10 bg-blue-600/10 border border-blue-500/20 rounded-xl flex items-center justify-center shrink-0">
                  <LuPackage className="w-5 h-5 text-blue-400 stroke-[1.75]" />
                </div>

                {/* Items + Address */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mb-2">
                    {order.items?.map((item, idx) => (
                      <span key={idx} className="text-blue-300 text-sm font-medium">
                        {item.name} ×{item.quantity}
                        <span className="text-slate-400 ml-1">({item.size})</span>
                        {item.cancelledQuantity > 0 && (
                          <span className="text-red-400 ml-1 text-xs">
                            [{item.cancelledQuantity} cancelled]
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                  <div className="text-slate-400 text-xs leading-relaxed">
                    <p className="text-slate-200 font-semibold">{order.address?.firstName} {order.address?.lastName}</p>
                    <p className="text-slate-400 mt-0.5">{order.address?.street}, {order.address?.city}, {order.address?.state} - {order.address?.pinCode}</p>
                    <p className="text-slate-400 mt-1 flex items-center gap-1.5"><LuPhone className="w-3.5 h-3.5 text-slate-500" /> {order.address?.phone}</p>
                    {(order.cancellations?.length > 0 || order.cancelReason) && (
                      <p className="text-red-300/90 mt-1.5">
                        Cancelled: {order.cancelReason || 'By customer'}
                        {order.cancelledAt && ` · ${new Date(order.cancelledAt).toLocaleDateString()}`}
                        {order.refundedAmount > 0 && ` · Refunded ₹${order.refundedAmount.toLocaleString('en-IN')} (${order.refundStatus})`}
                      </p>
                    )}
                  </div>
                </div>

                {/* Metadata */}
                <div className="flex flex-col gap-1 text-xs text-slate-400 w-full lg:border-l lg:border-slate-800/80 lg:pl-5">
                  <p>Items: <span className="text-slate-200 font-medium">{order.items?.length || 0}</span></p>
                  <p>Method: <span className="text-slate-200 font-medium">{order.paymentMethod}</span></p>
                  <p className="flex items-center gap-1">
                    Payment:{' '}
                    <span className={`inline-flex items-center gap-1 font-medium ${order.payment ? 'text-green-400' : 'text-yellow-400'}`}>
                      {order.payment ? (
                        <><LuCircleCheck className="w-3.5 h-3.5" /> Paid</>
                      ) : (
                        <><LuClock className="w-3.5 h-3.5" /> {order.paymentMethod === 'COD' ? 'Cash Due' : 'Pending'}</>
                      )}
                    </span>
                  </p>
                  <p>Date: <span className="text-slate-300">{new Date(order.date).toLocaleDateString()}</span></p>
                  <p className="text-lg font-bold text-white mt-1">₹{order.amount?.toLocaleString('en-IN')}</p>
                </div>

                {/* Status selector — only valid next transitions */}
                <div className="w-full flex flex-col justify-center gap-2 lg:border-l lg:border-slate-800/80 lg:pl-5">
                  {(() => {
                    const nextOpts = order.allowedNextStatuses || [];
                    const selectOpts = [order.status, ...nextOpts];
                    const disabled = nextOpts.length === 0;
                    return (
                      <select
                        value={order.status}
                        disabled={disabled}
                        onChange={e => statusHandler(order, e.target.value)}
                        className="w-full bg-slate-800/90 text-white text-xs px-3 py-2.5 rounded-xl border border-slate-700 hover:border-slate-600 focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        {selectOpts.map(s => (
                          <option key={s} value={s} className="bg-slate-900 text-slate-100 py-1">{s}</option>
                        ))}
                      </select>
                    );
                  })()}
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold text-center border ${STATUS_COLORS[order.status] || ''}`}>
                    {order.status}
                  </span>
                  {!['AWAITING_PAYMENT', 'PAYMENT_EXPIRED'].includes(order.status) && (
                    <button
                      type="button"
                      disabled={invoiceBusyId === order._id}
                      onClick={() => downloadAdminInvoice(order)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold border border-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      <LuDownload className="w-3.5 h-3.5" />
                      {invoiceBusyId === order._id ? 'Generating...' : 'Invoice PDF'}
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button
            type="button"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800/80 text-slate-300 rounded-xl text-xs sm:text-sm font-medium disabled:opacity-40 hover:bg-slate-700/80 transition-all border border-slate-700/60 cursor-pointer disabled:cursor-not-allowed"
          >
            <LuChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-slate-400 text-xs sm:text-sm font-medium">Page {page} of {totalPages}</span>
          <button
            type="button"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800/80 text-slate-300 rounded-xl text-xs sm:text-sm font-medium disabled:opacity-40 hover:bg-slate-700/80 transition-all border border-slate-700/60 cursor-pointer disabled:cursor-not-allowed"
          >
            Next
            <LuChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
      {/* COD Cash Collection Confirmation Modal */}
      {codConfirmOrder && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-white">Confirm COD Cash Collection</h3>
            <p className="text-sm text-slate-300">
              Confirm that <strong>₹{Number(codConfirmOrder.amount || 0).toLocaleString('en-IN')}</strong> was collected from{' '}
              <strong>{codConfirmOrder.address?.firstName} {codConfirmOrder.address?.lastName}</strong> for order{' '}
              <code>#{codConfirmOrder._id?.slice(-8).toUpperCase()}</code> before marking it Delivered.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCodConfirmOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => statusHandler(codConfirmOrder, 'Delivered', true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Collected &amp; Delivered
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export default Orders;
