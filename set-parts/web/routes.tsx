import { Route } from "react-router-dom";
import { PartsChecklistsPage } from "./PartsChecklistsPage.js";
import { SetPartsPage } from "./SetPartsPage.js";

export function setPartsRoutes() {
  return (
    <>
      <Route path="/parts" element={<PartsChecklistsPage />} />
      <Route path="/sets/:setNumber/parts" element={<SetPartsPage />} />
    </>
  );
}