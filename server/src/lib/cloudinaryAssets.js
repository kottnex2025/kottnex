import { v2 as cloudinary } from "cloudinary";

function configureCloudinary() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return false;
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET
  });

  return true;
}

export function publicIdFromCloudinaryUrl(url) {
  try {
    const parsedUrl = new URL(url);
    const marker = "/image/upload/";
    const markerIndex = parsedUrl.pathname.indexOf(marker);

    if (markerIndex === -1) {
      return "";
    }

    const uploadPath = parsedUrl.pathname.slice(markerIndex + marker.length);
    const pathParts = uploadPath.split("/");
    const firstPart = pathParts[0] || "";
    const hasTransformation = firstPart.includes(",") || /^(a|b|c|d|e|f|fl|g|h|l|o|q|r|t|u|w|x|y|z)_/.test(firstPart);
    const withoutTransform = hasTransformation ? pathParts.slice(1).join("/") : uploadPath;
    const withoutVersion = withoutTransform.replace(/^v\d+\//, "");
    return decodeURIComponent(withoutVersion).replace(/\.[a-zA-Z0-9]+$/, "");
  } catch {
    return "";
  }
}

export function collectCloudinaryPublicIds(product) {
  const explicitIds = (product.cloudinaryImages || []).map((image) => image.publicId).filter(Boolean);
  const imageUrls = [
    ...(product.images || []),
    product.thumbnail,
    ...(product.variants || []).flatMap((variant) => variant.images || [])
  ].filter(Boolean);
  const derivedIds = imageUrls.map(publicIdFromCloudinaryUrl).filter((publicId) => publicId.startsWith("kotnex/"));

  return [...new Set([...explicitIds, ...derivedIds])];
}

export async function deleteCloudinaryImages(publicIds) {
  const ids = [...new Set((publicIds || []).filter(Boolean))];

  if (!ids.length || !configureCloudinary()) {
    return { deleted: [], failed: ids };
  }

  const deleted = [];
  const failed = [];

  for (let index = 0; index < ids.length; index += 100) {
    const batch = ids.slice(index, index + 100);
    try {
      const result = await cloudinary.api.delete_resources(batch, { resource_type: "image" });
      deleted.push(...Object.entries(result.deleted || {}).filter(([, status]) => status === "deleted").map(([id]) => id));
      failed.push(...Object.entries(result.deleted || {}).filter(([, status]) => status !== "deleted").map(([id]) => id));
    } catch {
      failed.push(...batch);
    }
  }

  return { deleted, failed };
}
