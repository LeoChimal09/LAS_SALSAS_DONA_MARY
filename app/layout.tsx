import type { Metadata } from "next";
import localFont from "next/font/local";
import MuiThemeProvider from "@/components/shared/MuiThemeProvider";
import { I18nProvider } from "@/components/shared/I18nProvider";
import { CartProvider } from "@/features/cart/CartContext";
import { OrderHistoryProvider } from "@/features/checkout/OrderHistoryContext";
import { CustomerProfileProvider } from "@/features/customer/CustomerProfileContext";
import "./globals.css";

const geistSans = localFont({
  src: "../public/fonts/GeistVF.woff2",
  variable: "--font-geist-sans",
});

const geistMono = localFont({
  src: "../public/fonts/GeistMonoVF.woff2",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "Las Salsas Dona Mary",
  description: "Restaurant ordering service",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <I18nProvider>
          <MuiThemeProvider>
            <CustomerProfileProvider>
              <CartProvider>
                <OrderHistoryProvider>{children}</OrderHistoryProvider>
              </CartProvider>
            </CustomerProfileProvider>
          </MuiThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
