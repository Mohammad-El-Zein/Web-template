import axios from "axios";
import { API_URL } from "../config";

// Freie Uhrzeiten eines Tages: { date, enabled, open, slots: [{ time: "18:00", available: true }] }
export const fetchReservationSlots = async (date) => {
  const response = await axios.get(`${API_URL}/reservations/slots`, { params: { date } });
  return response.data;
};

// Tisch reservieren (ohne Konto): { name, phone, email?, date, time, guests, note? } -> { id, name, date, time, guests, status }
export const createReservation = async (reservation) => {
  const response = await axios.post(`${API_URL}/reservations`, reservation);
  return response.data;
};
