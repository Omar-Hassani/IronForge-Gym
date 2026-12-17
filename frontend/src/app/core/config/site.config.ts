/** Static gym information used across the public site (footer, contact page, WhatsApp button, SEO). */
export const SITE = {
  name: 'IronForge Gym',
  phone: '+20 100 000 0000',
  /** International format without "+" or spaces, used for wa.me links. */
  whatsapp: '201000000000',
  email: 'info@ironforge.gym',
  address: { en: '90th Street, New Cairo, Egypt', ar: 'شارع التسعين، القاهرة الجديدة، مصر' },
  mapEmbedUrl: 'https://www.google.com/maps?q=New+Cairo+90th+Street&output=embed',
  hours: { en: 'Daily 6:00 AM – 12:00 AM', ar: 'يومياً من 6:00 صباحاً حتى 12:00 منتصف الليل' },
  social: {
    instagram: 'https://instagram.com/',
    facebook: 'https://facebook.com/',
    youtube: 'https://youtube.com/',
    tiktok: 'https://tiktok.com/',
  },
  heroImage: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1920&q=80',
  aboutImage: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=1000&q=80',
  ctaImage: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1920&q=80',
} as const;

export const LANGUAGES = ['ar', 'en'] as const;
export type AppLanguage = (typeof LANGUAGES)[number];
