-- Nidus Trading — D1 schema aligned with Prisma field names (camelCase).
-- Image binaries live in R2; products.images stores JSON URL/key strings only.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS User (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  phone TEXT,
  company TEXT,
  role TEXT NOT NULL DEFAULT 'CUSTOMER',
  createdAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Account (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  providerAccountId TEXT NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at INTEGER,
  token_type TEXT,
  scope TEXT,
  id_token TEXT,
  session_state TEXT,
  FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS Account_provider_providerAccountId_key ON Account(provider, providerAccountId);

CREATE TABLE IF NOT EXISTS Session (
  id TEXT PRIMARY KEY NOT NULL,
  sessionToken TEXT NOT NULL UNIQUE,
  userId TEXT NOT NULL,
  expires DateTime NOT NULL,
  FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS VerificationToken (
  identifier TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires DateTime NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS VerificationToken_identifier_token_key ON VerificationToken(identifier, token);

CREATE TABLE IF NOT EXISTS Category (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image TEXT,
  icon TEXT,
  featured BOOLEAN NOT NULL DEFAULT false,
  sortOrder INTEGER NOT NULL DEFAULT 0,
  createdAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Product (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  shortDesc TEXT,
  sku TEXT NOT NULL UNIQUE,
  price REAL NOT NULL,
  discountPrice REAL,
  stock INTEGER NOT NULL DEFAULT 0,
  images TEXT NOT NULL DEFAULT '[]',
  specifications TEXT NOT NULL DEFAULT '{}',
  brand TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  featured BOOLEAN NOT NULL DEFAULT false,
  bestSeller BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  mpn TEXT,
  hsCode TEXT,
  countryOfOrigin TEXT,
  datasheetUrl TEXT,
  certifications TEXT NOT NULL DEFAULT '[]',
  warrantyPeriod TEXT,
  categoryId TEXT NOT NULL,
  createdAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categoryId) REFERENCES Category(id)
);
CREATE INDEX IF NOT EXISTS Product_categoryId_idx ON Product(categoryId);
CREATE INDEX IF NOT EXISTS Product_featured_idx ON Product(featured);
CREATE INDEX IF NOT EXISTS Product_bestSeller_idx ON Product(bestSeller);
CREATE INDEX IF NOT EXISTS Product_mpn_idx ON Product(mpn);

CREATE TABLE IF NOT EXISTS "Order" (
  id TEXT PRIMARY KEY NOT NULL,
  orderNumber TEXT NOT NULL UNIQUE,
  userId TEXT,
  customerName TEXT NOT NULL,
  customerEmail TEXT NOT NULL,
  customerPhone TEXT NOT NULL,
  company TEXT,
  shippingAddress TEXT NOT NULL,
  city TEXT,
  notes TEXT,
  adminNotes TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  subtotal REAL NOT NULL,
  discount REAL NOT NULL DEFAULT 0,
  tax REAL NOT NULL DEFAULT 0,
  shipping REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL,
  invoiceRemarks TEXT,
  createdAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES User(id)
);
CREATE INDEX IF NOT EXISTS Order_orderNumber_idx ON "Order"(orderNumber);
CREATE INDEX IF NOT EXISTS Order_customerEmail_idx ON "Order"(customerEmail);
CREATE INDEX IF NOT EXISTS Order_status_idx ON "Order"(status);

CREATE TABLE IF NOT EXISTS OrderItem (
  id TEXT PRIMARY KEY NOT NULL,
  orderId TEXT NOT NULL,
  productId TEXT,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  price REAL NOT NULL,
  quantity INTEGER NOT NULL,
  total REAL NOT NULL,
  FOREIGN KEY (orderId) REFERENCES "Order"(id) ON DELETE CASCADE,
  FOREIGN KEY (productId) REFERENCES Product(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS Inquiry (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  company TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  productInterest TEXT,
  quantity TEXT,
  status TEXT NOT NULL DEFAULT 'NEW',
  reply TEXT,
  repliedAt DateTime,
  userId TEXT,
  createdAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES User(id)
);
CREATE INDEX IF NOT EXISTS Inquiry_status_idx ON Inquiry(status);
CREATE INDEX IF NOT EXISTS Inquiry_email_idx ON Inquiry(email);

CREATE TABLE IF NOT EXISTS BlogPost (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  coverImage TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  published BOOLEAN NOT NULL DEFAULT false,
  publishedAt DateTime,
  author TEXT NOT NULL DEFAULT 'Nidus Trading',
  metaTitle TEXT,
  metaDesc TEXT,
  createdAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DateTime NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS BlogPost_published_idx ON BlogPost(published);
CREATE INDEX IF NOT EXISTS BlogPost_slug_idx ON BlogPost(slug);

CREATE TABLE IF NOT EXISTS SiteSetting (
  id TEXT PRIMARY KEY NOT NULL,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL
);
