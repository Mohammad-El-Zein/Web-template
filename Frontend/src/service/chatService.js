import axios from "axios";
import { API_URL } from "../config";

// Fragt den KI-Assistenten; messages = [{ role: "user" | "assistant", content }], beginnt und endet mit "user"
export const askAssistant = async (messages, lang) => {
  const response = await axios.post(`${API_URL}/chat`, { messages, lang }, { timeout: 45000 });
  return response.data.reply;
};
