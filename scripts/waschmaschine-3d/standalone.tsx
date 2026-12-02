import React from "react";
import { createRoot } from "react-dom/client";
import Washer3d from "../../src/app/ausprobieren/waschmaschine-3d/washer-3d";

// The generated offline document supplies the same three assets inline.
const mount = document.getElementById("washer");
const embedded = document.getElementById("washer-assets");
if (!mount || !embedded?.textContent) throw new Error("Die Offline-Datei ist unvollständig.");
const assets = JSON.parse(embedded.textContent);
createRoot(mount).render(<Washer3d assets={assets} />);
