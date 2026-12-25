/**
 * Transaction/shop photos for the landing photo wall.
 * All from Pexels (Pexels License — free to use, attribution appreciated).
 * Remote CDN URLs are used because the GitHub snapshot-push route is
 * text-only (no binary files). Full credits: CREDITS.md in repo root.
 */
export interface WallPhoto {
  id: number;
  photographer: string;
  page: string;
  alt: string;
}

export const WALL_PHOTOS: WallPhoto[] = [
  { id: 6612714, photographer: "Pavel Danilyuk", page: "https://www.pexels.com/photo/a-woman-in-black-shirt-using-a-payment-terminal-at-the-counter-6612714/", alt: "Customer using mobile phone for contactless payment at a shop counter" },
  { id: 4199526, photographer: "Jack Sparrow", page: "https://www.pexels.com/photo/paying-with-a-smartphone-4199526/", alt: "Customer paying with a smartphone at retail checkout" },
  { id: 12935098, photographer: "iMin Technology", page: "https://www.pexels.com/photo/device-on-counter-12935098/", alt: "Payment terminal on a retail counter" },
  { id: 9461623, photographer: "Mike Jones", page: "https://www.pexels.com/photo/a-person-black-smartphone-9461623/", alt: "Man using smartphone payment at a shop counter" },
  { id: 12935051, photographer: "iMin Technology", page: "https://www.pexels.com/photo/a-close-up-shot-of-a-person-scanning-a-qr-code-12935051/", alt: "Person scanning a QR code for payment at a retail counter" },
  { id: 3865907, photographer: "Gustavo Fring", page: "https://www.pexels.com/photo/women-paying-for-clothes-with-smartphone-3865907/", alt: "Customers paying with smartphone at a store counter" },
  { id: 4199586, photographer: "Jack Sparrow", page: "https://www.pexels.com/photo/woman-buying-a-pineapple-4199586/", alt: "Woman paying for groceries with a smartphone" },
  { id: 5239805, photographer: "kaboompics", page: "https://www.pexels.com/photo/a-person-making-a-payment-using-a-smartwatch-5239805/", alt: "Contactless payment at a store counter" },
  { id: 5835018, photographer: "Tim Samuel", page: "https://www.pexels.com/photo/crop-man-standing-near-cash-machine-5835018/", alt: "Payment at a small shop counter with digital register" },
  { id: 3928266, photographer: "Andrea Piacquadio", page: "https://www.pexels.com/photo/woman-in-black-long-sleeve-shirt-paying-at-a-cashier-3928266/", alt: "Customer making contactless payment at a counter" },
  { id: 6627903, photographer: "kaboompics", page: "https://www.pexels.com/photo/a-person-holding-a-bank-card-6627903/", alt: "Contactless payment at a checkout counter" },
  { id: 4921267, photographer: "RDNE Stock project", page: "https://www.pexels.com/photo/a-woman-receiving-money-from-the-customer-4921267/", alt: "Shopkeeper receiving payment from a customer" },
];

export function photoUrl(id: number, w = 600): string {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
}
