# 📱 Mobile POS App – Architecture & Screen Plan

This document describes the **screen flows, routes, reusable components, and folder structure** based on the final Figma design of the Mobile POS application.

## Tech Stack

- React Native (Expo)
- Expo Router
- NativeWind (Tailwind CSS)
- Offline-first POS architecture

---

## 1️⃣ Screen Groups & Navigation

### A. Authentication Flow

Screens shown before accessing the app.

#### Routes

```txt
app/(auth)/
├─ splash.tsx        # Splash / branding screen
├─ sign-in.tsx       # Login screen
└─ sign-up.tsx       # Create account screen

```

---

## 1️⃣ ROUTES

```txt
app/(tabs)/
├─ reports/
├─ today/
├─ counter/
├─ items/
└─ more/
```

### 2️⃣ Reports Module

```txt
app/(tabs)/reports/
├─ index.tsx # Reports dashboard
└─ receipts/
├─ index.tsx # Today’s receipts list
├─ [id].tsx # Receipt detail
├─ filter-date.tsx # Date range picker
└─ filter-category.tsx # Category filter
```

### 2️⃣ Optional Modal

```txt
app/(modals)/
└─ receipt-filters.tsx
```

## 3️⃣ Today Module

```txt
app/(tabs)/today/
└─ index.tsx
```

## 4️⃣ Counter (POS Ordering Flow)

```txt
app/(tabs)/counter/
├─ index.tsx # Counter home
├─ select-category.tsx
├─ current-order.tsx
├─ billing.tsx
├─ discount.tsx # Discount modal / screen
├─ customer-details.tsx
└─ payment/
├─ index.tsx # Select payment mode
├─ cash.tsx
├─ received.tsx
└─ receipt.tsx
```

## 5️⃣ Items (Inventory Management)

```txt
app/(tabs)/items/
├─ index.tsx # Inventory list
├─ add.tsx # Add product
└─ manage/
├─ simple.tsx
├─ advance.tsx
└─ categories.tsx
```

## 🧩 Reusable Components

### Layout Components

- **AppHeader**
  - Left: menu / back
  - Center: title or date
  - Right: profile avatar
- **Screen**
  - SafeArea + padding wrapper

### Report Components

- **ReportEmptyState**
- **ReportSummaryList**
- **SummaryRow**
- **DateNavigator**

### Receipt Components

- **ReceiptListItem**
- **ReceiptHeader**
- **ReceiptTable**
- **ReceiptTotals**
- **ReceiptActions**

### POS Components

- **ProductCard**
- **OrderItemRow**
- **OrderSummary**
- **PaymentOptionCard**
- **AmountPad**
- **SuccessState**

### Shared UI Atoms

- **AppText** (default **Poppins**)
- **AppInput**
- **AppButton**
- **IconButton**
- **Card**
- **Divider**
- **Chip**
- **RadioItem**

## 7️⃣ Project Folder Structure (Scalable)

```txt
mobile-pos/
├─ app/
│ ├─ \_layout.tsx
│ ├─ (auth)/
│ ├─ (tabs)/
│ ├─ (modals)/
│
├─ src/
│ ├─ components/
│ │ ├─ ui/
│ │ ├─ layout/
│ │ ├─ reports/
│ │ ├─ receipts/
│ │ ├─ counter/
│ │ └─ inventory/
│ ├─ features/
│ │ ├─ auth/
│ │ ├─ reports/
│ │ ├─ counter/
│ │ └─ inventory/
│ ├─ lib/
│ │ ├─ api/
│ │ ├─ db/ # offline storage
│ │ └─ storage/
│ ├─ constants/
│ └─ assets/
│
├─ tailwind.config.js
├─ babel.config.js
└─ package.json

```
