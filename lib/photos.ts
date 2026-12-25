/**
 * Transaction/shop photos for the landing hero slideshow + photo wall.
 * All from Pexels (Pexels License — free to use, attribution appreciated).
 * Remote CDN URLs are used because the GitHub snapshot-push route is
 * text-only (no binary files). Full credits: CREDITS.md in repo root.
 * Every URL verified HTTP 200 image/jpeg on 25 Dec 2026.
 */
export interface WallPhoto {
  id: number;
  photographer: string;
  page: string;
  alt: string;
  shop: string;
  amount: number;
  verdict: "green" | "yellow" | "red";
}

export const WALL_PHOTOS: WallPhoto[] = [
  { id: 12935051, photographer: "iMin Technology", page: "https://www.pexels.com/photo/a-close-up-shot-of-a-person-scanning-a-qr-code-12935051/", alt: "Person scanning a QR code for payment at a retail counter", shop: "QR Payment Counter", amount: 500, verdict: "green" },
  { id: 33339360, photographer: "Ars Visions", page: "https://www.pexels.com/photo/street-vendor-making-traditional-indian-chai-33339360/", alt: "Vendor preparing steaming chai on the streets of Varanasi, India", shop: "Chai Stall, Varanasi", amount: 40, verdict: "green" },
  { id: 36317181, photographer: "Narasimhan AVPL", page: "https://www.pexels.com/photo/bustling-indian-grocery-store-interior-scene-36317181/", alt: "Busy Indian grocery store with a man checking stock amidst colorful products", shop: "Kirana Store", amount: 1250, verdict: "green" },
  { id: 33561774, photographer: "Soumya sivadutta das", page: "https://www.pexels.com/photo/street-vendor-stall-in-kolkata-india-33561774/", alt: "Street vendor stall in Kolkata selling snacks and essentials", shop: "Kolkata Stall", amount: 120, verdict: "yellow" },
  { id: 12495827, photographer: "The.sahil.photography", page: "https://www.pexels.com/photo/man-opening-product-12495827/", alt: "South Asian shopkeeper organizing products in his store", shop: "General Store", amount: 750, verdict: "green" },
  { id: 13095530, photographer: "Deepak Bhandari", page: "https://www.pexels.com/photo/elderly-man-reading-a-newspaper-inside-his-store-13095530/", alt: "Elderly man in a small snack stall surrounded by merchandise", shop: "Snack Stall, Mumbai", amount: 80, verdict: "green" },
  { id: 21575651, photographer: "Anubrata Saha", page: "https://www.pexels.com/photo/a-man-at-a-market-stall-21575651/", alt: "Street vendor serving chai in clay cups at a bustling market", shop: "Tea Stall", amount: 60, verdict: "green" },
  { id: 4570082, photographer: "Ravi Kant", page: "https://www.pexels.com/photo/indian-street-food-stall-4570082/", alt: "Vibrant Indian street food stall with steaming dishes", shop: "Street Food Stall", amount: 250, verdict: "yellow" },
  { id: 27407427, photographer: "Abid Muhammed", page: "https://www.pexels.com/photo/a-street-vendor-selling-food-on-a-sidewalk-27407427/", alt: "Quaint street tea shop in a Kerala village", shop: "Tea Shop, Kerala", amount: 100, verdict: "green" },
  { id: 32913713, photographer: "Pratik Chavan", page: "https://www.pexels.com/photo/shopkeeper-in-traditional-indian-market-setting-32913713/", alt: "Shopkeeper working in a traditional Indian market stall", shop: "Market Stall", amount: 999, verdict: "red" },
  { id: 26861411, photographer: "Pexels User", page: "https://www.pexels.com/photo/man-working-in-store-26861411/", alt: "Man working in a colorful, bustling Indian grocery store", shop: "Grocery Store", amount: 2000, verdict: "green" },
  { id: 16143230, photographer: "Iqbal farooz", page: "https://www.pexels.com/photo/elderly-man-standing-and-cooking-16143230/", alt: "Senior man preparing tea outdoors in Srinagar street", shop: "Chai Stall, Srinagar", amount: 50, verdict: "green" },
  { id: 6612714, photographer: "Pavel Danilyuk", page: "https://www.pexels.com/photo/a-woman-in-black-shirt-using-a-payment-terminal-at-the-counter-6612714/", alt: "Customer using mobile phone for contactless payment at a shop counter", shop: "Mobile Payment", amount: 499, verdict: "green" },
  { id: 4199526, photographer: "Jack Sparrow", page: "https://www.pexels.com/photo/paying-with-a-smartphone-4199526/", alt: "Customer paying with a smartphone at retail checkout", shop: "Smartphone Payment", amount: 1500, verdict: "yellow" },
];

/** First 10 cycle one-by-one in the hero panel. */
export const HERO_PHOTOS = WALL_PHOTOS.slice(0, 10);

export function photoUrl(id: number, w = 600): string {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
}
