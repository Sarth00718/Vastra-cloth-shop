import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import { Product } from '../models/productModel.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const looksDir = path.join(__dirname, '../../frontend/public/looks');

const looks = [
  [45, "Kesari border saree", "Sarees", "Amber", 5490, "Festive"],
  [94, "Aarohi bridal lehenga", "Lehengas", "Red", 18990, "Wedding"],
  [80, "Gulab bandhgala", "Jackets", "Rose", 7490, "Wedding", "Men"],
  [20, "Ruhani dupatta set", "Kurta sets", "Red", 3290, "Festive"],
  [47, "Chandni border saree", "Sarees", "Ivory", 4590, "Wedding"],
  [61, "Noor wedding sherwani", "Sherwanis", "Ivory", 13990, "Wedding", "Men"],
  [14, "Laal embroidered lehenga", "Lehengas", "Red", 11990, "Wedding"],
  [6, "Suraj kurta", "Kurtas", "Amber", 2190, "Everyday", "Men"],
  [35, "Neel floral saree", "Sarees", "Navy", 2790, "Everyday"],
  [41, "Sitara lehenga", "Lehengas", "Ivory", 12990, "Wedding"],
  [18, "Bagh Nehru jacket", "Jackets", "Green", 3990, "Festive", "Men"],
  [26, "Bela printed kurta", "Kurtas", "Ivory", 1990, "Everyday"],
  [65, "Phool embroidered lehenga", "Lehengas", "Rose", 7890, "Festive"],
  [74, "Haldi kurta", "Kurtas", "Yellow", 2490, "Festive", "Men"],
  [16, "Panna contrast saree", "Sarees", "Green", 4890, "Festive"],
  [86, "Meher sherwani", "Sherwanis", "Rose", 12490, "Wedding", "Men"],
  [49, "Marigold kurta set", "Kurta sets", "Yellow", 3590, "Festive"],
  [101, "Zoya bridal lehenga", "Lehengas", "Brown", 16490, "Wedding"],
  [38, "Kesar gold border saree", "Sarees", "Amber", 6590, "Wedding"],
  [66, "Jashn two-tone lehenga", "Lehengas", "Green", 7990, "Festive"],
];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const run = async () => {
  try {
    await connectDB();

    const deleted = await Product.deleteMany({});
    console.log(`Removed ${deleted.deletedCount} old products from MongoDB.`);

    const productsToInsert = [];

    for (const [id, name, subCategory, color, price, occasion, category = "Women"] of looks) {
      const filePath = path.join(looksDir, `${id}.webp`);
      if (!fs.existsSync(filePath)) {
        console.warn(`Missing image file: ${filePath}, skipping ${name}`);
        continue;
      }

      console.log(`Uploading ${name} (${id}.webp) to Cloudinary...`);
      const upload = await cloudinary.uploader.upload(filePath, {
        resource_type: 'image',
        folder: 'vastra_traditional',
        public_id: `look_${id}`,
        overwrite: true,
      });

      const url = upload.secure_url;
      productsToInsert.push({
        name,
        description: `${color} ${subCategory.toLowerCase()} from our ${occasion} collection.`,
        price,
        category,
        subCategory,
        color,
        occasion,
        sizes: subCategory === "Sarees" ? ["Free size"] : ["XS", "S", "M", "L", "XL", "XXL"],
        bestseller: occasion === "Wedding",
        date: Date.now(),
        stock: 50,
        image1: url,
        image2: url,
        image3: url,
        image4: url,
        tags: [category.toLowerCase(), subCategory.toLowerCase(), color.toLowerCase(), occasion.toLowerCase()],
      });
    }

    if (productsToInsert.length > 0) {
      const inserted = await Product.insertMany(productsToInsert);
      console.log(`Successfully inserted ${inserted.length} traditional products into MongoDB.`);
    } else {
      console.log('No products were inserted.');
    }

    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
};

run();
