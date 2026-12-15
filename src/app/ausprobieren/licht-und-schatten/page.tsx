import type { Metadata } from "next";
import Experiment from "./experiment";

export const metadata: Metadata = {
  title: "Licht und Schatten · Bildung in Bildern",
  description: "Bewege die Lampe oder die Tasse und schau auf den Schatten.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Experiment />;
}
