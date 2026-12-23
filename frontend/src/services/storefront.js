import api from "./api";
import admin from "./admin/adminApi";
const path = "/api/storefront";
let pending;
export function loadStorefront() {
  if (!pending)
    pending = api
      .get(path)
      .then((res) => res.data)
      .finally(() => {
        pending = null;
      });
  return pending;
}
export const readEditor = () => admin.get(path + "/admin").then((r) => r.data);
export const publishStore = (data) =>
  admin.put(path + "/admin", data).then((r) => r.data);
export async function uploadMedia(file) {
  const data = new FormData();
  data.append("file", file);
  const res = await admin.post(path + "/media", data, { timeout: 120000 });
  return res.data.url;
}
