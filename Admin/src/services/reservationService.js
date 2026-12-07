import api from './api';

// Reservierungen sortiert nach Datum und Uhrzeit; params optional: { from, to, status } (Datum als "yyyy-MM-dd")
// Ohne from/to liefert das Backend heute bis heute + 60 Tage
export const getReservations = async (params = {}) => {
  const response = await api.get('/admin/reservations', { params });
  return response.data;
}

// status: "PENDING" | "CONFIRMED" | "DECLINED" | "CANCELLED"
export const updateReservationStatus = async (reservationId, status) => {
  const response = await api.patch(`/admin/reservations/${reservationId}/status`, { status });
  return response.data;
}

export const deleteReservation = async (reservationId) => {
  const response = await api.delete(`/admin/reservations/${reservationId}`);
  return response.status === 204 || response.status === 200;
}
