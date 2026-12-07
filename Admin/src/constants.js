// Kategorien kommen aus der Datenbank (GET /api/admin/categories)

// Gleiche Grenze wie im Backend
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export const ORDER_STATUSES = ['PENDING', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

// Adresse der Kunden-Website (lokal z. B. VITE_WEBSITE_URL=http://localhost:5180)
export const WEBSITE_URL = import.meta.env.VITE_WEBSITE_URL || 'https://flavorhaus.elzein.dev';
