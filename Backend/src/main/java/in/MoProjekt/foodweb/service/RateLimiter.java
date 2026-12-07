package in.MoProjekt.foodweb.service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Einfaches Limit pro Stunde (im Speicher), damit niemand die KI-Kosten in die Höhe treibt
@Component
public class RateLimiter {

    private static final long WINDOW_MILLIS = 60 * 60 * 1000;

    @Value("${nutrition.rate-limit.per-ip}")
    private int limitPerClient;

    @Value("${nutrition.rate-limit.global}")
    private int globalLimit;

    private final Map<String, AtomicInteger> counters = new ConcurrentHashMap<>();
    private final AtomicInteger globalCounter = new AtomicInteger();
    private long windowStart = System.currentTimeMillis();

    public synchronized boolean tryAcquire(String clientKey) {
        resetIfWindowExpired();
        if (globalCounter.get() >= globalLimit) {
            return false;
        }
        AtomicInteger counter = counters.computeIfAbsent(clientKey, key -> new AtomicInteger());
        if (counter.get() >= limitPerClient) {
            return false;
        }
        counter.incrementAndGet();
        globalCounter.incrementAndGet();
        return true;
    }

    // Eigenes Limit pro Client (z. B. Reservierungen), zählt nicht zum KI-Gesamtlimit
    public synchronized boolean tryAcquire(String clientKey, int limit) {
        resetIfWindowExpired();
        AtomicInteger counter = counters.computeIfAbsent(clientKey, key -> new AtomicInteger());
        if (counter.get() >= limit) {
            return false;
        }
        counter.incrementAndGet();
        return true;
    }

    private void resetIfWindowExpired() {
        long now = System.currentTimeMillis();
        if (now - windowStart >= WINDOW_MILLIS) {
            counters.clear();
            globalCounter.set(0);
            windowStart = now;
        }
    }
}
