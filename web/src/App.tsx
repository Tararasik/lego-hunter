import { Link, Route, Routes } from "react-router-dom";
import { BrowsePage } from "./pages/BrowsePage.js";
import { HomePage } from "./pages/HomePage.js";
import { SetPage } from "./pages/SetPage.js";
import { setPartsRoutes } from "@set-parts/routes.js";

export default function App() {
  return (
    <div className="app">
      <header className="site-header">
        <Link to="/" className="brand">
          LEGO Hunter · OLX UA
        </Link>
        <nav className="site-nav">
          <Link to="/">Home</Link>
          <Link to="/browse">Browse</Link>
          <Link to="/parts">Parts</Link>
        </nav>
      </header>
      <main className="site-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          {setPartsRoutes()}
          <Route path="/sets/:setNumber" element={<SetPage />} />
          <Route path="/browse" element={<BrowsePage />} />
        </Routes>
      </main>
    </div>
  );
}