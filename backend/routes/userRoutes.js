import express from "express";
import {
  getCurrentUser,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "../controllers/userController.js";
import isAuth from "../middlewares/isAuth.js";

const router = express.Router();

router.route("/getcurrentuser").post(isAuth, getCurrentUser);
router.get("/addresses", isAuth, getAddresses);
router.post("/addresses", isAuth, addAddress);
router.put("/addresses/:addressId", isAuth, updateAddress);
router.patch("/addresses/:addressId/default", isAuth, setDefaultAddress);
router.delete("/addresses/:addressId", isAuth, deleteAddress);

export default router;
