package in.MoProjekt.foodweb.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import in.MoProjekt.foodweb.io.ChatRequest;
import in.MoProjekt.foodweb.io.ChatResponse;
import in.MoProjekt.foodweb.service.ChatAssistantService;
import in.MoProjekt.foodweb.service.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    // Kosten begrenzen: nur die letzten Nachrichten, jede höchstens 1000 Zeichen
    private static final int MAX_MESSAGES = 12;
    private static final int MAX_MESSAGE_LENGTH = 1000;

    private final ChatAssistantService chatService;
    private final RateLimiter rateLimiter;

    public ChatController(ChatAssistantService chatService, RateLimiter rateLimiter) {
        this.chatService = chatService;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping
    public ChatResponse chat(@RequestBody ChatRequest request, HttpServletRequest httpRequest) {
        List<ChatRequest.Message> messages = request.getMessages();
        if (!isValid(messages)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid chat request");
        }
        if (!rateLimiter.tryAcquire("chat:" + clientIp(httpRequest))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests");
        }
        return new ChatResponse(chatService.reply(messages, request.getLang()));
    }

    // Abwechselnd Kunde/Assistent, beginnt und endet mit dem Kunden
    private boolean isValid(List<ChatRequest.Message> messages) {
        if (messages == null || messages.isEmpty() || messages.size() > MAX_MESSAGES || messages.size() % 2 == 0) {
            return false;
        }
        for (int i = 0; i < messages.size(); i++) {
            ChatRequest.Message message = messages.get(i);
            String expectedRole = i % 2 == 0 ? "user" : "assistant";
            if (message == null || !expectedRole.equals(message.getRole()) || message.getContent() == null
                    || message.getContent().isBlank() || message.getContent().length() > MAX_MESSAGE_LENGTH) {
                return false;
            }
        }
        return true;
    }

    // Railway steht als Proxy davor, daher die echte IP aus dem Header lesen (wie im AiController)
    private String clientIp(HttpServletRequest request) {
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            return parts[parts.length - 1].trim();
        }
        return request.getRemoteAddr();
    }
}
