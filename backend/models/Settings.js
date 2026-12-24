import { createFirestoreModel } from '../utils/firestoreModel.js';

const Settings = createFirestoreModel('Settings', 'settings', {
  uniqueFields: ['key'],
  cacheTtlMs: 5 * 60 * 1000,
  defaults: {
    key: 'global',
    // Website Identity & SEO Settings
    websiteTitle: 'Celina Clothing',
    metaDescription: 'Quality Apparel. Modern Silhouettes. Uncompromising Fits.',
    seoKeywords: 'fashion, clothing, e-commerce, celina clothing, ethnic, western',
    contactEmail: 'support@celinaclothing.com',
    contactPhone: '+91 99999 99999',
    businessAddress: 'Celina Clothing Pvt Ltd, Outer Ring Road, Bangalore, India',
    googleMapsLink: 'https://maps.google.com',

    // Social Media Links
    socialFacebook: '',
    socialInstagram: '',
    socialWhatsapp: '',
    socialYoutube: '',
    socialTwitter: '',
    socialLinkedin: '',

    // Appearance Settings
    companyName: 'Celina Clothing',
    themeColorMain: '#B08D57',
    themeColorBurgundy: '#0B1A30',
    themeColorBg: '#ffffff',
    fontStyle: 'Poppins',
    websiteWidth: '1280px',
    borderRadius: '8px',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
    homepageLayout: ['Hero', 'Sponsors', 'Arrivals', 'Young', 'App', 'Instagram', 'Footer'],

    // Media Settings
    websiteLogo: { public_id: '', url: '/assets/logo_icon.png' },
    footerLogo: { public_id: '', url: '/assets/logo_text.png' },
    favicon: { public_id: '', url: '/favicon.ico' },
    paymentIcons: [],

    // Navigation Menu Customizer
    navigationMenu: [],

    // Payment Options Toggle
    enableRazorpay: true,
    enableCOD: true,

    // Shipping Rules
    shippingCharges: 99,
    freeShippingLimit: 1299,
    deliveryTime: '3-5 business days',
    deliveryAreas: 'All India',

    // Homepage Dynamic Content Sections
    homepageHero: { show: true },
    flashSale: {
      isActive: false,
      title: 'Daily Deals End Tonight',
      subtitle: 'Limited time offers on best sellers, festive edits, and cotton essentials.',
      offerTitle: 'Limited Time Offers',
      offerSubtitle: 'Extra 15% off selected collections.',
      link: '/shop?sale=true',
      endsAt: ''
    },
    homepageSponsors: { show: true, images: [] },
    homepagePromoBanners: [],
    homepageNewsletter: {
      title: 'Sign up for our newsletter',
      subtitle: 'Get the latest updates on new arrivals and offers',
      show: true
    },
    announcementText: 'Flash festive edit is live. Free shipping above Rs. 1299 and extra 10% off with CELINA10.',
    couponPopupCode: 'CELINA10',
    newsletterPopupTitle: 'Private Drop Alerts',
    exitIntentOffer: 'LASTCHANCE',
    referralBanner: 'Give Rs. 250, get Rs. 250.',
    giftCardMessage: 'Digital gifts for every celebration.',

    // Advanced no-code SEO fields
    openGraphTitle: '',
    openGraphImage: '',
    twitterCard: 'summary_large_image',
    canonicalUrl: '',
    sitemapUrl: '/sitemap.xml',
    robotsTxt: 'User-agent: *\nAllow: /',
    schemaOrg: '',

    // Admin managed operational templates and notes
    emailTemplates: {},
    paymentSettings: 'Razorpay enabled, COD enabled',
    shippingRules: 'Free shipping above Rs. 1299. Standard delivery 3-5 business days.',
    reportNotes: '',
    testimonials: [],

    // Custom dynamically managed fields list for dropdown selectors in product forms
    availableSizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    availableColors: ['Pink', 'Gold', 'Ivory', 'Blue', 'Black', 'White', 'Beige', 'Red', 'Green', 'Navy'],
    availableCollections: ['Ethnic Festive', 'Traditional Classics', 'Premium Silk', 'Linen Casuals', 'Royal Formal', 'Smart Casuals', 'Wedding Premium', 'Regular'],
    availableSeasons: ['Spring', 'Summer', 'Autumn', 'Winter', 'All'],
    availableSubcategories: ['Kurtas', 'Tees', 'Jeans', 'Jackets', 'Suits', 'Sneakers', 'Formal Shoes', 'Bags', 'Watches', 'Sarees', 'Dresses', 'Tops']
  }
});

export default Settings;
