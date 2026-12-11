package com.geocool.exception;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private ResponseEntity<Map<String, String>> err(HttpStatus s, String msg) {
        return ResponseEntity.status(s).body(Map.of("status", "error", "message", msg));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> invalid(MethodArgumentNotValidException e) {
        return err(HttpStatus.BAD_REQUEST, "Invalid coordinates: all 4 fields required, within valid lat/lon range");
    }

    @ExceptionHandler(ResourceAccessException.class)
    public ResponseEntity<Map<String, String>> pythonDown(ResourceAccessException e) {
        return err(HttpStatus.SERVICE_UNAVAILABLE, "Routing engine is unavailable or timed out");
    }

    // Python rejected the request (e.g. point outside study area): pass its message to the user.
    @ExceptionHandler(HttpClientErrorException.class)
    public ResponseEntity<Map<String, String>> pythonRejected(HttpClientErrorException e) {
        String msg = "Routing engine rejected the request";
        try {
            JsonNode n = new ObjectMapper().readTree(e.getResponseBodyAsString());
            if (n.hasNonNull("message")) msg = n.get("message").asText();
        } catch (Exception ignored) { }
        return err(HttpStatus.UNPROCESSABLE_ENTITY, msg);
    }

    @ExceptionHandler(HttpStatusCodeException.class)
    public ResponseEntity<Map<String, String>> pythonError(HttpStatusCodeException e) {
        return err(HttpStatus.BAD_GATEWAY, "Routing engine returned an error: " + e.getStatusCode());
    }
}
