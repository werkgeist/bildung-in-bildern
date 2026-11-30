import type { Metadata } from "next";
import Washer3d from "./washer-3d";

export const metadata: Metadata = {
  title: "Die Waschmaschine von innen · Bildung in Bildern",
  description: "Schau in die Waschmaschine und beweg die Trommel selbst.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Washer3d />;
}
