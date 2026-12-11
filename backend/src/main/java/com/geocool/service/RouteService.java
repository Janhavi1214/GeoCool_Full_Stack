package com.geocool.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.geocool.dto.RouteRequest;
import com.geocool.entity.SearchHistory;
import com.geocool.repository.SearchHistoryRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class RouteService {

    private final RestTemplate rest;
    private final SearchHistoryRepository repo;
    private final String pythonUrl;

    public RouteService(RestTemplate rest, SearchHistoryRepository repo,
                        @Value("${python.service.url}") String pythonUrl) {
        this.rest = rest;
        this.repo = repo;
        this.pythonUrl = pythonUrl;
    }

    public JsonNode getOptimalRoute(RouteRequest r) {
        // 1. log search
        repo.save(new SearchHistory(r.startLat(), r.startLon(), r.endLat(), r.endLon()));

        // 2. forward to Python (snake_case keys, as per Flask contract)
        Map<String, Object> body = new HashMap<>();
        body.put("start_lat", r.startLat());
        body.put("start_lon", r.startLon());
        body.put("end_lat", r.endLat());
        body.put("end_lon", r.endLon());
        if (r.speedKmh() != null) body.put("speed_kmh", r.speedKmh());
        if (r.mileageKmpl() != null) body.put("mileage_kmpl", r.mileageKmpl());
        if (r.fuelPricePerL() != null) body.put("fuel_price", r.fuelPricePerL());

        // 3. pass Python response straight through
        return rest.postForObject(pythonUrl + "/calculate", body, JsonNode.class);
    }

    public List<SearchHistory> recentSearches() {
        return repo.findTop20ByOrderByCreatedAtDesc();
    }
}
