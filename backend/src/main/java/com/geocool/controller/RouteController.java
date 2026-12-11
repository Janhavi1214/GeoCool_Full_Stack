package com.geocool.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.geocool.dto.RouteRequest;
import com.geocool.entity.SearchHistory;
import com.geocool.service.RouteService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/routes")
public class RouteController {

    private final RouteService service;

    public RouteController(RouteService service) { this.service = service; }

    @PostMapping("/get-optimal")
    public ResponseEntity<JsonNode> getOptimal(@Valid @RequestBody RouteRequest req) {
        return ResponseEntity.ok(service.getOptimalRoute(req));
    }

    @GetMapping("/history")
    public List<SearchHistory> history() { return service.recentSearches(); }
}
