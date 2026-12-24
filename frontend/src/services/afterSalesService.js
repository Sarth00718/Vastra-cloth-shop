import api from "./api.js";

export const afterSalesService = {
  getPolicy: async () => {
    const res = await api.get("/api/aftersales/policy");
    return res.data.policy;
  },
  uploadImages: async (files) => {
    const data = new FormData();
    for (const file of files) data.append("images", file);
    const res = await api.post("/api/aftersales/upload", data, {
      timeout: 120000,
    });
    return res.data.urls || [];
  },
  createReturn: async (orderId, payload) => {
    const res = await api.post(`/api/aftersales/${orderId}/return`, payload);
    return res.data;
  },
  createExchange: async (orderId, payload) => {
    const res = await api.post(`/api/aftersales/${orderId}/exchange`, payload);
    return res.data;
  },
  cancelExchange: async (orderId, exchangeId) => {
    const res = await api.post(
      `/api/aftersales/${orderId}/exchange/${exchangeId}/cancel`,
    );
    return res.data;
  },
};
