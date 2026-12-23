import api from "./api.js";

const inFlight = new Map();
export const productService = {
  getProducts: async (params = {}, signal) => {
    const queryParams = { limit: 24, live: "yes", ...params };
    const key = JSON.stringify(queryParams);
    const request = () =>
      api.get("/api/product/list", { signal, params: queryParams });
    // Abortable searches keep their own lifecycle.
    if (!signal && !inFlight.has(key)) {
      inFlight.set(
        key,
        request().finally(() => inFlight.delete(key)),
      );
    }
    const response = await (signal ? request() : inFlight.get(key));
    // Support both old shape {products:[]} and new paginated shape {data:[]}
    return {
      facets: response.data.facets,
      total: response.data.pagination?.total,
      products: response.data.data || response.data.products || [],
    };
  },

  getProduct: async (id) => {
    const response = await api.get(`/api/product/${id}`);
    return response.data.product;
  },
};
