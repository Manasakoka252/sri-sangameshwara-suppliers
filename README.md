# Sri Sangameshwara Suppliers

A complete web application for an event management and catering equipment rental business. The platform provides a customer-facing storefront to browse rental items and place orders, as well as a comprehensive admin portal to manage inventory, view orders, and showcase past events.

## Features

### Customer Portal
- **Product Catalog**: Browse items across categories like Catering Equipment, Furniture and Seating, Decoration, and Stage Setup.
- **Shopping Cart**: Add items to the cart, adjust quantities, and place an order.
- **WhatsApp Integration**: Orders are seamlessly forwarded to the business owner via WhatsApp for quick communication.
- **Past Events Gallery**: View high-quality photos from past events to build trust and showcase the business's expertise.
- **Mobile Responsive**: Fully optimized for mobile devices with a smooth, app-like experience.

### Admin Dashboard
- **Inventory Management**: Add, edit, or delete items. Support for item variations (e.g., different sizes and prices for the same product).
- **Order Management**: View incoming orders, customer details, and update order statuses (Pending, Confirmed, Rejected).
- **Gallery Management**: Upload and manage photos for the Past Events gallery.
- **Secure Access**: Protected login portal for the business owner to manage the platform safely.

## Tech Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (with Boxicons for icons and Google Fonts used).
- **Backend / API**: Node.js, Express.js.
- **Database**: PostgreSQL (hosted on Supabase).
- **File Storage**: Cloudinary (via `multer-storage-cloudinary` for uploading item images and gallery photos).

## Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd shop
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root directory and add your credentials:
   ```env
   DATABASE_URL=postgresql://user:password@host:port/database
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   PORT=3000
   ```

4. **Run the Application:**
   Start the server:
   ```bash
   npm start
   ```
   Or use nodemon for development:
   ```bash
   npm run dev
   ```

5. **Access the Application:**
   - Storefront: `http://localhost:3000/`
   - Admin Login: `http://localhost:3000/admin/login.html` (Default credentials configured in `server.js` or `api.js`)

## License
&copy; 2026 Sri Sangameshwara Suppliers. All Rights Reserved.
