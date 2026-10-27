import type { Metadata } from "next";
import WashingMachineExperiment from "@/components/experiments/WashingMachineExperiment";

export const metadata: Metadata = {
  title: "Die Waschmaschine · Bildung in Bildern",
  description: "Wäsche vorbereiten, innen beim Waschen und Spülen zusehen und Schleudern verstehen. Eine interaktive Erklärung.",
};
export default function WashingMachinePage() {
  return <WashingMachineExperiment />;
}
