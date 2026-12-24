import api from "./api.js";

export const addressService = {
  getAddresses: async () => {
    const res = await api.get("/api/user/addresses");
    return res.data.addresses || [];
  },
  addAddress: async (address) => {
    const res = await api.post("/api/user/addresses", address);
    return res.data;
  },
  updateAddress: async (addressId, address) => {
    const res = await api.put(`/api/user/addresses/${addressId}`, address);
    return res.data;
  },
  deleteAddress: async (addressId) => {
    const res = await api.delete(`/api/user/addresses/${addressId}`);
    return res.data;
  },
  setDefaultAddress: async (addressId) => {
    const res = await api.patch(`/api/user/addresses/${addressId}/default`);
    return res.data;
  },
};
