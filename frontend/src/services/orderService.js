import api from "./api.js";

export const orderService = {
  getUserOrders: async () => {
    const res = await api.get("/api/order/userorders");
    return res.data.orders || res.data || [];
  },
  getOrderById: async (orderId) => {
    const res = await api.get(`/api/order/${orderId}`);
    return res.data.order;
  },
  placeCodOrder: async (payload) => {
    const res = await api.post("/api/order/place", payload);
    return res.data;
  },
  createRazorpayOrder: async (payload) => {
    const res = await api.post("/api/order/razorpay", payload);
    return res.data;
  },
  verifyRazorpayPayment: async (response) => {
    const res = await api.post("/api/order/verifyrazorpay", response);
    return res.data;
  },
  cancelOrder: async (orderId, reason, items) => {
    const res = await api.post(`/api/order/${orderId}/cancel`, {
      reason,
      ...(items && items.length ? { items } : {}),
    });
    return res.data;
  },
  returnOrder: async (orderId, reason) => {
    const res = await api.post(`/api/order/${orderId}/return`, { reason });
    return res.data;
  },
  retryPayment: async (orderId) => {
    const res = await api.post(`/api/order/${orderId}/retry-payment`);
    return res.data;
  },
  checkPaymentStatus: async (orderId) => {
    const res = await api.post(`/api/order/${orderId}/check-payment`);
    return res.data;
  },
  downloadInvoicePdf: async (order) => {
    const res = await api.get(`/api/order/${order._id}/invoice`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `VASTRA-${order.invoiceNumber || `Invoice-${order._id?.slice(-8)}`}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
