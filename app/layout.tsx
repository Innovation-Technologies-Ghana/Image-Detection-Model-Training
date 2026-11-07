import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Identity Detector — Photo Verification",
  description:
    "Upload a photo and a custom-trained YOLO model checks whether it matches the registered person.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
