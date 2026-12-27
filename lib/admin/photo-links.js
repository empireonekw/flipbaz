import "server-only";
import { connectDB } from "@/lib/db";
import { UploadError } from "@/lib/storage";
import { downloadImages } from "./dropship";
import { rememberNewPhotos } from "./new-photos";

const BY_HAND = "Save the photo to your device and upload it instead.";

/** eBay's photo addresses hold the size (s-l500.jpg); ask for the largest. */
function largestEbay(u) {
  return u.hostname === "i.ebayimg.com" ? u.href.replace(/\/s-l\d+\.(?=\w+)/, "/s-l1600.") : u.href;
}

/**
 * Get the photos behind one pasted link: a photo address, or a public Google
 * Drive / Dropbox folder. Shop product pages (eBay…) are not read: eBay forbids
 * programs on its pages and blocks them, so we explain what to copy instead.
 * @param {string} link
 * @param {{ folder: "products"|"dropship", max: number }} opts
 * @returns {Promise<string[]>} stored URLs, not yet part of a product
 * @throws {UploadError} with a message for the admin
 */
export async function fetchPhotoLink(link, { folder, max }) {
  let u;
  try {
    u = new URL(link);
  } catch {
    throw new UploadError("This is not a link. It should start with https://");
  }
  if (u.protocol === "http:") u.protocol = "https:";
  if (/(^|\.)ebay\.[a-z.]+$/i.test(u.hostname)) {
    throw new UploadError('This is an eBay page, not a photo. Open it, right-click the photo (on a phone: press and hold), choose "Copy image address" and paste that.');
  }
  await connectDB();
  const big = largestEbay(u);
  let urls;
  try {
    urls = await downloadImages(big, folder, max).catch((err) => {
      if (big === u.href) throw err;
      return downloadImages(u.href, folder, max); // no large version: take the one pasted
    });
  } catch (err) {
    if (err?.name === "TimeoutError") throw new UploadError(`The website took too long to answer. Try again, or: ${BY_HAND}`);
    if (!(err instanceof UploadError)) {
      if (err?.name === "TypeError") throw new UploadError(`Couldn't reach this website. Check the link. ${BY_HAND}`);
      throw err;
    }
    if (/HTTP (401|403)/.test(err.message)) throw new UploadError(`This website doesn't let us download its photos. ${BY_HAND}`);
    if (/HTTP (404|410)/.test(err.message)) throw new UploadError("There is no photo at this link any more.");
    if (/^Got a web page/.test(err.message) && !/(google|dropbox)\.com$/.test(u.hostname)) {
      throw new UploadError('This link opens a web page, not a photo. Right-click the photo, choose "Copy image address" and paste that.');
    }
    throw err;
  }
  await rememberNewPhotos(urls);
  return urls;
}
