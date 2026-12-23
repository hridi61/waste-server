import multer from "multer";
import cloudinary from "../config/cloudinary";

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error("শুধু JPG, PNG বা WEBP ছবি দেওয়া যাবে")),
});

export const uploadToCloudinary = (buffer: Buffer, folder: string) =>
  new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder }, (err, result) =>
        err || !result
          ? reject(err)
          : resolve({ url: result.secure_url, publicId: result.public_id })
      )
      .end(buffer);
  });

export const deleteFromCloudinary = (publicId?: string) =>
  publicId ? cloudinary.uploader.destroy(publicId) : Promise.resolve();