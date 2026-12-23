import { v2 as cloudinary } from "cloudinary";
import {
  readDraft,
  publish,
  facets,
  storefront,
} from "../services/storefront.js";
export async function index(req, res) {
  res.set("Cache-Control", "no-cache").json(await storefront());
}
export async function admin(req, res) {
  const [doc, options] = await Promise.all([readDraft(), facets()]);
  res
    .set("Cache-Control", "no-store")
    .json({ content: { __v: 0, ...doc.toObject() }, options });
}
export async function save(req, res) {
  res.json(await publish(req.body));
}
export async function upload(req, res) {
  if (!req.file)
    return res.status(400).json({ message: "Choose an image or video" });
  const result = await new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          cloud_name: process.env.CLOUDINARY_NAME,
          api_key: process.env.CLOUDINARY_API_KEY,
          api_secret: process.env.CLOUDINARY_API_SECRET,
          resource_type: req.file.mimetype.startsWith("video/")
            ? "video"
            : "image",
          folder: "vastra/storefront",
          allowed_formats: [
            "webp",
            "jpeg",
            "jpg",
            "png",
            "avif",
            "mp4",
            "webm",
          ],
        },
        (err, file) =>
          err
            ? reject(
                Object.assign(new Error("Cloudinary upload failed"), {
                  statusCode: 502,
                }),
              )
            : resolve(file),
      )
      .end(req.file.buffer);
  });
  res.json({ url: result.secure_url });
}
