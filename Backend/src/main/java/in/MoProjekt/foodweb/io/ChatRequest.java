package in.MoProjekt.foodweb.io;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// Verlauf des Chats (abwechselnd "user"/"assistant", die letzte Nachricht vom Kunden) und die Sprache der Website
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatRequest {

    private List<Message> messages;
    private String lang;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Message {
        private String role;
        private String content;
    }
}
