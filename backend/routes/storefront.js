import { Router } from "express";
import multer from "multer";
import adminAuth from "../middlewares/adminAuth.js";
import { index, admin, save, upload } from "../controllers/storefront.js";
const router = Router();
const media = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 25 * 1024 * 1024, fields: 0 },
  fileFilter: (req, file, cb) =>
    cb(
      null,
      /^(image\/(jpeg|webp|png|avif)|video\/(mp4|webm))$/.test(file.mimetype),
    ),
});
router.get("/", index);
router.get("/admin", adminAuth, admin);
router.put("/admin", adminAuth, save);
router.post("/media", adminAuth, media.single("file"), upload);
router.use((err, req, res, next) => {
  if (err.name === "ValidationError")
    return res
      .status(400)
      .json({ message: Object.values(err.errors)[0].message });
  if (["StrictModeError", "CastError", "MulterError"].includes(err.name))
    return res
      .status(400)
      .json({ message: "Invalid field or file. Upload one file up to 25 MB." });
  if (err.name === "VersionError" || err.code === 11000)
    return res
      .status(409)
      .json({ message: "Storefront changed. Reload before saving." });
  if (err.statusCode)
    return res.status(err.statusCode).json({ message: err.message });
  return res
    .status(500)
    .json({ message: "Storefront temporarily unavailable" });
});
export default router;
