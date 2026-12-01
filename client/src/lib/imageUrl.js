// Deliver a device-appropriate, modern image from Cloudinary without changing
// the original asset saved in the admin panel.
export function optimizedImageUrl(url, width) {
  if (!url || !url.includes('res.cloudinary.com/') || !url.includes('/image/upload/')) return url

  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto:good,c_limit,w_${width},dpr_auto/`)
}
