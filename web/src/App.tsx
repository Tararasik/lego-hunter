import { Link, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage.js";
import { SetPage } from "./pages/SetPage.js";

export default function App() {
  return (
    <div className="app">
      <header className="site-header">
        <Link to="/" className="brand">
          LEGO Technic · OLX UA
        </Link>
      </header>
      <main className="site-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/sets/:setNumber" element={<SetPage />} />
        </Routes>
      </main>
    </div>
  );
}