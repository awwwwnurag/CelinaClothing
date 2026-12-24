export const ADMIN_NAV_GROUPS = [
  {
    id: 'daily',
    title: 'Daily Work',
    subtitle: 'Check these every day',
    defaultOpen: true,
    items: [
      {
        id: 'overview',
        label: 'Home',
        help: "Quick summary of today's sales, orders, and low stock items.",
        keywords: 'dashboard summary home sales overview stats'
      },
      {
        id: 'orders',
        label: 'Orders',
        help: 'View customer orders and update status from Waiting to Pack → On the Way → Delivered.',
        keywords: 'orders delivery shipping pack tracking payment cod'
      },
      {
        id: 'returns',
        label: 'Returns & Refunds',
        help: 'Approve or reject customer return, exchange, and cancellation requests.',
        keywords: 'return exchange cancel refund request'
      },
      {
        id: 'inventory',
        label: 'Stock Alerts',
        help: 'See which products are running low or completely out of stock so you can refill them.',
        keywords: 'stock low out inventory refill alert quantity'
      }
    ]
  },
  {
    id: 'catalog',
    title: 'Products & Stock',
    subtitle: 'Items you sell',
    defaultOpen: true,
    items: [
      {
        id: 'products',
        label: 'All Products',
        help: 'Browse all items in your shop. Click Edit to change price, stock, or photos.',
        keywords: 'products items catalog edit price delete list'
      },
      {
        id: 'product-form',
        label: 'Add New Product',
        help: 'Fill in the item name, price, stock, size, color, and photo to put it in your shop.',
        keywords: 'add new create product item upload photo price'
      },
      {
        id: 'categories',
        label: 'Categories',
        help: 'Group your products (like Kurtis, Co-ord Sets, Bottom Wear, Dupattas).',
        keywords: 'category categories group kurtis sarees'
      },
      {
        id: 'brands',
        label: 'Brands',
        help: 'Add or edit the brand names shown on your products.',
        keywords: 'brand brands label maker'
      }
    ]
  },
  {
    id: 'customers',
    title: 'Offers & Customers',
    subtitle: 'Sales & shoppers',
    defaultOpen: true,
    items: [
      {
        id: 'coupons',
        label: 'Discount Coupons',
        help: 'Create promo codes (like FLAT10) that customers can apply at checkout.',
        keywords: 'coupon discount offer promo code sale flat10'
      },
      {
        id: 'users',
        label: 'Customers',
        help: 'See registered customers, their past orders, or turn an account on/off.',
        keywords: 'customers users accounts buyers people'
      },
      {
        id: 'reviews',
        label: 'Customer Reviews',
        help: 'Read ratings left by shoppers, approve/hide them, or post a reply.',
        keywords: 'reviews rating stars feedback reply approve'
      },
      {
        id: 'store-credit',
        label: 'Customer Wallet',
        help: 'Give store credit to a customer for refunds or goodwill.',
        keywords: 'wallet store credit refund money balance'
      }
    ]
  },
  {
    id: 'look',
    title: 'Store Look',
    subtitle: 'How your shop looks',
    defaultOpen: false,
    items: [
      {
        id: 'banners',
        label: 'Homepage Banners',
        help: 'Change the large sliding pictures and headlines shown at the top of your shop.',
        keywords: 'banner slider hero image home picture'
      },
      {
        id: 'homepage-builder',
        label: 'Homepage Sections',
        help: 'Turn the Flash Sale offer banner ON/OFF and choose the order of sections on your Home page.',
        keywords: 'homepage layout sections flash sale offer countdown builder'
      },
      {
        id: 'media',
        label: 'Photos & Files',
        help: 'Upload and reuse photos across your products and banners.',
        keywords: 'photos images upload media library pictures'
      },
      {
        id: 'theme',
        label: 'Colors & Fonts',
        help: 'Customize your shop colors, fonts, and button style.',
        keywords: 'theme color font style design appearance'
      },
      {
        id: 'pages',
        label: 'Info Pages',
        help: 'Edit text on pages like About Us, FAQs, Privacy Policy, and Terms.',
        keywords: 'pages about faq contact privacy terms policy'
      }
    ]
  },
  {
    id: 'tools',
    title: 'Reports & Settings',
    subtitle: 'Advanced tools',
    defaultOpen: false,
    items: [
      {
        id: 'analytics',
        label: 'Sales Report',
        help: 'View your earnings, best-selling items, and top categories.',
        keywords: 'analytics report sales chart revenue top selling'
      },
      {
        id: 'settings',
        label: 'Store Settings',
        help: 'Update shop name, phone, email, address, shipping charge, and payment options.',
        keywords: 'settings shop name phone address shipping cod razorpay payment'
      },
      {
        id: 'website-cms',
        label: 'Menus & Popups',
        help: 'Edit top menu links, announcement bar text, popups, and customer testimonials.',
        keywords: 'cms menu navigation popup announcement testimonials'
      },
      {
        id: 'bulk-tools',
        label: 'Excel Upload / Download',
        help: 'Download all products as a spreadsheet or upload many products at once.',
        keywords: 'bulk import export csv excel spreadsheet upload download'
      },
      {
        id: 'sku-barcodes',
        label: 'Product Codes (SKU)',
        help: 'Auto-generate unique item codes and barcodes for products.',
        keywords: 'sku barcode code inventory id'
      },
      {
        id: 'seo',
        label: 'Google Search (SEO)',
        help: 'Set titles and descriptions so customers find your shop on Google.',
        keywords: 'seo google search meta description keywords'
      },
      {
        id: 'email-templates',
        label: 'Email Messages',
        help: 'Edit the automatic messages sent to customers by email.',
        keywords: 'email template message mail order'
      }
    ]
  }
];

export const getAdminTabMeta = (tabId, isEditing = false) => {
  for (const group of ADMIN_NAV_GROUPS) {
    const item = group.items.find((i) => i.id === tabId);
    if (item) {
      if (tabId === 'product-form' && isEditing) {
        return {
          ...item,
          label: 'Edit Product',
          help: 'Update the details, price, stock, or photos of this product and click Save.',
          groupId: group.id,
          groupTitle: group.title
        };
      }
      return {
        ...item,
        groupId: group.id,
        groupTitle: group.title
      };
    }
  }
  return {
    id: tabId,
    label: 'Dashboard',
    help: 'Manage your shop.',
    groupId: 'daily',
    groupTitle: 'Daily Work'
  };
};
