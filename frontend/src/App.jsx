import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import TravelForm from "./pages/TravelForm";
import TripResults from "./pages/TripResults";
import { useState } from "react";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<TravelForm />} />
        <Route path="/trip/:id" element={<TripResults />} />
      </Routes>
    </BrowserRouter>
  );
}
