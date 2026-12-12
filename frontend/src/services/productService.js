import api from './api.js';

export const productService = {
  getProducts: async (params = {},signal) => {
    const queryParams = { limit: 24, ...params };
    const response = await api.get('/api/product/list', { signal, params: queryParams });
    // Support both old shape {products:[]} and new paginated shape {data:[]}
    return { facets: response.data.facets, total: response.data.pagination?.total, products: response.data.data || response.data.products || [] };
  },

  getProduct: async (id) => {
    const response = await api.get(`/api/product/${id}`);
    return response.data.product;
  },
};
