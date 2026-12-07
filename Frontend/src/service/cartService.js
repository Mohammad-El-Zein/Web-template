import axios from "axios";
import { API_URL as BASE_API_URL } from "../config";

const API_URL = `${BASE_API_URL}/cart`;

export const addToCart = async (foodId, token) => {
  try {
    await axios.post(
      API_URL,
      { foodId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch (error) {
    console.error(
      "Beim Hinzufügen zum Warenkorb ist ein Fehler aufgetreten.",
      error
    );
  }
};

export const removeQtyFromCart = async (foodId, token) => {
  try {
    await axios.post(
      API_URL + "/remove",
      { foodId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch (error) {
    console.error(
      "Beim Entfernen aus dem Warenkorb ist ein Fehler aufgetreten.",
      error
    );
  }
};

export const deleteItemFromCart = async (foodId, token) => {
  try {
    await axios.delete(API_URL + "/item", {
      headers: { Authorization: `Bearer ${token}` },
      data: { foodId },
    });
  } catch (error) {
    console.error("Fehler beim kompletten Entfernen", error);
  }
};

export const getCartData = async (token) => {
  try {
    const response = await axios.get(API_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.data.items;
  } catch (error) {
    console.error("Fehler beim Abrufen des Warenkorbinhalts", error);
  }
};
// Warenkorb im Backend leeren (nach einer abgeschlossenen Bestellung)
export const clearCartData = async (token) => {
  try {
    await axios.delete(API_URL, { headers: { Authorization: `Bearer ${token}` } });
  } catch (error) {
    console.error("Warenkorb konnte nicht geleert werden", error);
  }
};
