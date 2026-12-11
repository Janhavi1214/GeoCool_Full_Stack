package com.geocool.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "search_history")
public class SearchHistory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Double startLat, startLon, endLat, endLon;
    private LocalDateTime createdAt = LocalDateTime.now();

    public SearchHistory() {}
    public SearchHistory(Double startLat, Double startLon, Double endLat, Double endLon) {
        this.startLat = startLat; this.startLon = startLon;
        this.endLat = endLat; this.endLon = endLon;
    }
    public Long getId() { return id; }
    public Double getStartLat() { return startLat; }
    public Double getStartLon() { return startLon; }
    public Double getEndLat() { return endLat; }
    public Double getEndLon() { return endLon; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
